export function parseEureciaTimesheet(text) {
  const lines = text.split('\n').map(l => l.trim()).filter(l => l);
  const entries = [];

  const dayNames = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

  const matchesDay = (line) => dayNames.some(d => line === d || line.startsWith(d + ' ') || line.startsWith(d + '\t'));
  const isDayHeader = matchesDay;

  for (let i = 0; i < lines.length; i++) {
    if (isDayHeader(lines[i])) {
      const entry = parseDay(lines, i, dayNames);
      if (entry) entries.push(entry);
    }
  }

  return entries;
}

function parseDay(lines, startIdx, dayNames) {
  const dayName = lines[startIdx];
  let i = startIdx + 1;

  const isNextDay = (idx) => {
    if (idx >= lines.length) return true;
    return dayNames.some(d => lines[idx] === d);
  };
  const isBareDayName = (line) => dayNames.some(d => line === d);

  // Skip total block: (, total, )
  while (i < lines.length && !isNextDay(i) &&
         (lines[i] === '(' || lines[i] === ')' || lines[i].match(/^\d{2}:\d{2}$/))) {
    i++;
  }

  if (i >= lines.length || isNextDay(i)) return null;

  // Date
  let date = null;
  const dm = lines[i].match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (dm) { date = `${dm[3]}-${dm[2]}-${dm[1]}`; i++; }

  // Parse slots: [start, end, duration(ignore), comment]
  const slots = [];

  while (i < lines.length && !isNextDay(i)) {
    const st = lines[i].match(/^(\d{2}:\d{2})$/);
    if (!st) { i++; continue; }
    const startTime = st[1]; i++;
    if (i >= lines.length || isNextDay(i)) break;

    const et = lines[i].match(/^(\d{2}:\d{2})$/);
    if (!et) { i++; continue; }
    const endTime = et[1]; i++;
    if (i >= lines.length || isNextDay(i)) break;

    // duration (skip)
    if (lines[i]?.match(/^\d{2}:\d{2}$/)) i++;

    // comment
    let comment = '';
    if (i < lines.length && !isBareDayName(lines[i]) && !lines[i].match(/^\d{2}:\d{2}$/)) {
      comment = lines[i];
      i++;
    }

    const slotBadges = extractBadgeTimes(comment);
    slots.push({ displayStart: startTime, displayEnd: endTime, badgeStart: slotBadges.start, badgeEnd: slotBadges.end, rawComment: comment });
  }

  if (slots.length === 0) return null;

  const morning = slots[0];
  const afternoon = slots[1];

  let startMorning = morning.badgeStart || morning.displayStart;
  let endMorning = morning.badgeEnd || morning.displayEnd;
  let startAfternoon = afternoon ? (afternoon.badgeStart || afternoon.displayStart) : null;
  let endAfternoon = afternoon ? (afternoon.badgeEnd || afternoon.displayEnd) : null;

  const toMin = (t) => { if (!t) return 0; const [h, m] = t.split(':').map(Number); return h * 60 + m; };
    const isAbsence = (c) => c && /cong[ée]s|cp\b|rtt\b|f[ée]ri[ée]|vacances|pentec[oô]te|no[eë]l|p[aâ]ques|ascension|assomption|toussaint|absence|maladie|arr[êe]t|d[ée]placement|mission|client|formation|stage|[ée]cole|ecole|jour de l.?an|fete du travail|victoire|armistice/i.test(c);

  // School/training: single slot spanning >5h AND absence → split into morning + afternoon
  if (!afternoon && morning.badgeStart && morning.badgeEnd && (toMin(morning.badgeEnd) - toMin(morning.badgeStart) > 300) && isAbsence(morning.rawComment)) {
    endMorning = '12:30';
    startAfternoon = '14:00';
    endAfternoon = morning.badgeEnd;
  }

  // Badge end far from display end (>2h) → belongs to afternoon, not morning
  if (morning.badgeEnd && morning.displayEnd !== '00:00' && (toMin(morning.badgeEnd) - toMin(morning.displayEnd) > 120)) {
    if (afternoon && !afternoon.badgeEnd) endAfternoon = morning.badgeEnd;
    endMorning = morning.displayEnd;
  }

  if (morning.displayStart === '00:00' && morning.displayEnd === '00:00' && !morning.badgeStart && !morning.badgeEnd && isAbsence(morning.rawComment)) {
    startMorning = '09:00'; endMorning = '12:30';
    startAfternoon = '14:00'; endAfternoon = '17:30';
  }
  if (afternoon && afternoon.displayStart === '00:00' && afternoon.displayEnd === '00:00' && !afternoon.badgeStart && !afternoon.badgeEnd && isAbsence(afternoon.rawComment)) {
    startAfternoon = afternoon.badgeStart || '14:00';
    endAfternoon = afternoon.badgeEnd || '17:30';
  }

  // If displayStart == displayEnd and no badgeEnd:
  // - Official Eurécia comment → end is truly unknown (null)
  // - Manual note → displayed time is the real departure badge (keep it)
  const isOfficial = (c) => c && c.includes('Application de la tolérance');

  if (morning.displayStart === morning.displayEnd && !morning.badgeEnd) {
    endMorning = isOfficial(morning.rawComment) ? null : endMorning;
  }
  if (afternoon && afternoon.displayStart === afternoon.displayEnd && !afternoon.badgeEnd) {
    endAfternoon = isOfficial(afternoon.rawComment) ? null : endAfternoon;
  }

  // Skip all-zero days (no work, no badges)
  const isZero = (t) => !t || t === '00:00';
  if (isZero(startMorning) && isZero(endMorning) && (!startAfternoon || isZero(startAfternoon)) && (!endAfternoon || isZero(endAfternoon))
      && !morning.badgeStart && !morning.badgeEnd && !afternoon?.badgeStart && !afternoon?.badgeEnd) {
    return null;
  }

  const fix = (t) => t ? t.padStart(5, '0') : null;

  const badgeComments = [morning.badgeStart, morning.badgeEnd, afternoon?.badgeStart, afternoon?.badgeEnd]
    .filter(Boolean).map(t => `badgeage réel à ${t}`);
  const rawComments = [morning.rawComment, afternoon?.rawComment].filter(Boolean);
  const comment = rawComments.some(isAbsence)
    ? rawComments.join(' | ')
    : (badgeComments.length > 0 ? badgeComments.join(' | ') : rawComments.join(' | '));

  const classification = classifyComment(comment, rawComments);

  return {
    date,
    start_morning: fix(startMorning),
    end_morning: fix(endMorning),
    start_afternoon: fix(startAfternoon),
    end_afternoon: fix(endAfternoon),
    comment,
    source: 'paste',
    entry_type: classification.entry_type,
    day_fraction: classification.day_fraction,
  };
}

function classifyComment(comment, rawComments) {
  const raw = (rawComments || []).join(' | ');
  const c = (comment || '').toLowerCase();
  const cn = c.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  const fractionMatch = (comment || '').match(/\((\d+[.,]?\d*)\s*j/i);
  let dayFraction = 1;
  if (fractionMatch) {
    const v = parseFloat(fractionMatch[1].replace(',', '.'));
    if (v > 0 && v <= 1) dayFraction = v;
  } else if (/0[.,]5\s*jour|mi[- ]?journee|demi[- ]?journee/i.test(comment || '')) {
    dayFraction = 0.5;
  }

  const isLeave = /cong[ée]s|(\bcp\b)|\brtt\b|absence/i.test(cn);
  const isSchool = /[ée]cole|ecole|formation|stage/i.test(cn);
  const isHoliday = /jour de l.?an|paques|ascension|pentecote|toussaint|armistice|assomption|fete du travail|victoire|noel|ferie|férié/i.test(cn);
  const isSick = /maladie|arret|arrêt/i.test(cn);
  const hasRealBadge = /badgeage r[ée]el/i.test(c);

  // Mixed: leave mentioned but real work badge exists
  if (isLeave && hasRealBadge) {
    return { entry_type: 'mixed', day_fraction: dayFraction, leave_type: 'leave' };
  }
  if (isSick && hasRealBadge) {
    return { entry_type: 'mixed', day_fraction: dayFraction, leave_type: 'sick' };
  }
  if (isLeave) return { entry_type: 'leave', day_fraction: dayFraction };
  if (isSick) return { entry_type: 'sick', day_fraction: dayFraction };
  if (isSchool) return { entry_type: 'school', day_fraction: 1 };
  if (isHoliday) return { entry_type: 'holiday', day_fraction: 1 };
  return { entry_type: 'work', day_fraction: 1 };
}

function extractBadgeTimes(comment) {
  const result = { start: null, end: null };
  if (!comment) return result;

  const stdStart = comment.match(/l'heure de début.*?badgeage réel à (\d{2}:\d{2})/i);
  const stdEnd = comment.match(/l'heure de fin.*?badgeage réel à (\d{2}:\d{2})/i);
  if (stdStart) result.start = stdStart[1];
  if (stdEnd) result.end = stdEnd[1];

  if (!stdStart && !stdEnd) {
    const all = [...comment.matchAll(/badgeage réel à (\d{2}:\d{2})/gi)];
    if (all.length === 1) result.start = all[0][1];
    if (all.length === 2) { result.start = all[0][1]; result.end = all[1][1]; }
  }

  const toTime = (h, m) => `${String(Number(h)).padStart(2, '0')}:${String(Number(m)).padStart(2, '0')}`;
  if (!result.start) {
    const ms = comment.match(/(retour|reprise|début|pause).*?(\d{1,2})[h:](\d{2})/i);
    if (ms) result.start = toTime(ms[2], ms[3]);
  }
  if (!result.end) {
    // "fin de pause" = end of break = resumption (start), not end
    const me = comment.match(/(départ|fin|sortie).*?(\d{1,2})[h:](\d{2})/i);
    if (me && !/pause/i.test(me[0])) result.end = toTime(me[2], me[3]);
  }

  if (!result.start && !result.end && /école|ecole|formation|stage/i.test(comment)) {
    const times = [...comment.matchAll(/(\d{2}:\d{2}):\d{2}/g)];
    if (times.length >= 2) {
      result.start = times[0][1];
      result.end = times[times.length - 1][1];
    }
  }

  return result;
}

export function calculateTotal(startM, endM, startA, endA, breakMin, startCredit) {
  const toMin = (t) => {
    if (!t) return 0;
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
  };

  // Clamp morning start to start_credit if badge is earlier
  const effectiveStartM = (startCredit && startM && toMin(startM) < toMin(startCredit)) ? startCredit : startM;

  let morning = 0;
  if (effectiveStartM && endM) {
    const m = toMin(endM) - toMin(effectiveStartM);
    if (m > 0) morning = m;
  }

  let afternoon = 0;
  if (startA && endA) {
    const a = toMin(endA) - toMin(startA);
    if (a > 0) afternoon = a;
  }

  const totalMin = morning + afternoon;
  return Math.round((totalMin / 60) * 100) / 100;
}
