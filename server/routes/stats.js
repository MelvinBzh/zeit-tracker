import { Router } from 'express';
import { getDb } from '../db.js';
import { calculateTotal } from '../parser.js';

const router = Router();

function fmtLocal(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function calcBonusMinutes(entry, globalCredit) {
  const credit = entry.start_credit || globalCredit;
  if (!entry.start_morning || !credit) return 0;
  const [sh, sm] = entry.start_morning.split(':').map(Number);
  const [ch, cm] = credit.split(':').map(Number);
  const startMin = sh * 60 + sm;
  const creditMin = ch * 60 + cm;
  if (startMin < creditMin) return creditMin - startMin;
  return 0;
}

function getGlobalCredit(db) {
  return db.prepare('SELECT value FROM settings WHERE key = ?').get('start_credit')?.value || null;
}

function getType(e) {
  return e.entry_type || 'work';
}

function isWorkDay(e) {
  const t = getType(e);
  return t === 'work' || t === 'mixed';
}
function isSchoolDay(e) { return getType(e) === 'school'; }
function isLeaveDay(e) {
  const t = getType(e);
  return t === 'leave' || t === 'holiday' || t === 'sick';
}
function isAbsenceDay(e) { return isLeaveDay(e) || isSchoolDay(e); }

function dayLeaveFraction(e) {
  const t = getType(e);
  if (t === 'leave' || t === 'holiday' || t === 'sick') return (e.day_fraction != null ? e.day_fraction : 1);
  if (t === 'mixed') return (e.day_fraction != null ? e.day_fraction : 0.5); // leave portion
  return 0;
}

function summarize(rows, dailyTarget) {
  let workHours = 0, schoolHours = 0, leaveHours = 0;
  let workDays = 0, schoolDays = 0, leaveDays = 0, mixedDays = 0;
  let leaveDayCount = 0; // in days (can be 0.5)
  for (const r of rows) {
    const t = getType(r);
    const h = r.total_worked || 0;
    if (t === 'work') { workHours += h; if (h > 0) workDays++; }
    else if (t === 'mixed') {
      // real worked hours count as work; leave portion is credited separately
      workHours += h; workDays++; mixedDays++;
      leaveDayCount += (r.day_fraction != null ? r.day_fraction : 0.5);
    }
    else if (t === 'school') { schoolHours += h; if (h > 0) schoolDays++; }
    else if (t === 'leave' || t === 'holiday' || t === 'sick') {
      leaveHours += h; leaveDays++;
      leaveDayCount += (r.day_fraction != null ? r.day_fraction : 1);
    }
  }
  const activityHours = Math.round((workHours + schoolHours) * 100) / 100;
  const activityDays = workDays + schoolDays;
  // credited: school days count as full target, leave days count as target*fraction (mixed leave portion credited but work hours already real)
  const creditedLeaveHours = Math.round(leaveDayCount * dailyTarget * 100) / 100;
  const coveredHours = Math.round((workHours + schoolHours + creditedLeaveHours) * 100) / 100;
  return {
    work_hours: Math.round(workHours * 100) / 100,
    school_hours: Math.round(schoolHours * 100) / 100,
    leave_hours: Math.round(leaveHours * 100) / 100,
    work_days: workDays,
    school_days: schoolDays,
    leave_days: leaveDays,
    mixed_days: mixedDays,
    leave_day_count: Math.round(leaveDayCount * 100) / 100,
    activity_hours: activityHours,
    activity_days: activityDays,
    work_avg: workDays > 0 ? Math.round((workHours / workDays) * 100) / 100 : 0,
    activity_avg: activityDays > 0 ? Math.round((activityHours / activityDays) * 100) / 100 : 0,
    credited_leave_hours: creditedLeaveHours,
    covered_hours: coveredHours,
  };
}

router.get('/week/:date', (req, res) => {
  const db = getDb();
  const d = new Date(req.params.date + 'T12:00:00');
  const day = d.getDay();
  const diffToMon = (day === 0 ? -6 : 1) - day;
  const monday = new Date(d);
  monday.setDate(d.getDate() + diffToMon);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);

  const start = fmtLocal(monday);
  const end = fmtLocal(sunday);
  const target = parseFloat(db.prepare('SELECT value FROM settings WHERE key = ?').get('weekly_target')?.value || '35');
  const dailyTarget = parseFloat(db.prepare('SELECT value FROM settings WHERE key = ?').get('daily_target')?.value || '7');

  const rows = db.prepare(
    'SELECT * FROM time_entries WHERE date >= ? AND date <= ? ORDER BY date ASC'
  ).all(start, end);

  const total = rows.reduce((s, r) => s + (r.total_worked || 0), 0);
  const summary = summarize(rows, dailyTarget);

  res.json({
    start,
    end,
    days: rows,
    total_worked: Math.round(total * 100) / 100,
    target,
    remaining: Math.round((target - summary.covered_hours) * 100) / 100,
    ...summary,
  });
});

router.get('/month/:year/:month', (req, res) => {
  const db = getDb();
  const { year, month } = req.params;
  const m = parseInt(month);
  const y = parseInt(year);
  const start = `${y}-${String(m).padStart(2, '0')}-01`;
  const lastDay = new Date(y, m, 0).getDate();
  const end = `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  const dailyTarget = parseFloat(db.prepare('SELECT value FROM settings WHERE key = ?').get('daily_target')?.value || '7');

  const rows = db.prepare(
    'SELECT * FROM time_entries WHERE date >= ? AND date <= ? ORDER BY date ASC'
  ).all(start, end);

  const total = rows.reduce((s, r) => s + (r.total_worked || 0), 0);
  const workedDays = rows.filter(r => (r.total_worked || 0) > 0).length;
  const workingDays = countWorkingDays(y, m, lastDay);
  const globalCredit = getGlobalCredit(db);
  const totalBonus = rows.reduce((s, r) => s + calcBonusMinutes(r, globalCredit), 0);
  const summary = summarize(rows, dailyTarget);
  // theoretical based on working days minus full leave/sick/holiday days (not mixed, not school)
  const absenceDaysOff = rows
    .filter(r => ['leave','holiday','sick'].includes(getType(r)))
    .reduce((s, r) => s + (r.day_fraction != null ? r.day_fraction : 1), 0);
  const adjustedWorkingDays = Math.max(0, workingDays - absenceDaysOff);
  const theoretical = Math.round(adjustedWorkingDays * dailyTarget * 100) / 100;
  // remaining vs theoretical: work + school count as done
  const doneForTarget = Math.round((summary.work_hours + summary.school_hours) * 100) / 100;

  res.json({
    year: y,
    month: m,
    days: rows,
    total_worked: Math.round(total * 100) / 100,
    worked_days: workedDays,
    working_days: workingDays,
    adjusted_working_days: Math.round(adjustedWorkingDays * 100) / 100,
    daily_target: dailyTarget,
    theoretical,
    remaining: Math.round((theoretical - doneForTarget) * 100) / 100,
    total_bonus: Math.round((totalBonus / 60) * 100) / 100,
    absence_days: Math.round(absenceDaysOff * 100) / 100,
    ...summary,
  });
});

router.get('/year/:year', (req, res) => {
  const db = getDb();
  const { year } = req.params;
  const y = parseInt(year);
  const start = `${year}-01-01`;
  const end = `${year}-12-31`;
  const dailyTarget = parseFloat(db.prepare('SELECT value FROM settings WHERE key = ?').get('daily_target')?.value || '7');

  const rows = db.prepare(
    'SELECT * FROM time_entries WHERE date >= ? AND date <= ? ORDER BY date ASC'
  ).all(start, end);

  const total = rows.reduce((s, r) => s + (r.total_worked || 0), 0);
  const globalCredit = getGlobalCredit(db);
  const totalBonus = rows.reduce((s, r) => s + calcBonusMinutes(r, globalCredit), 0);
  const summary = summarize(rows, dailyTarget);

  const monthly = {};
  for (let m = 1; m <= 12; m++) {
    const monthStr = String(m).padStart(2, '0');
    const monthRows = rows.filter(r => r.date.startsWith(`${year}-${monthStr}`));
    const monthWorkRows = monthRows.filter(r => (r.total_worked || 0) > 0);
    const ms = summarize(monthRows, dailyTarget);
    const lastDay = new Date(y, m, 0).getDate();
    const workingDays = countWorkingDays(y, m, lastDay);
    const absenceDaysOff = monthRows
      .filter(r => ['leave','holiday','sick'].includes(getType(r)))
      .reduce((s, r) => s + (r.day_fraction != null ? r.day_fraction : 1), 0);
    const adjustedWorkingDays = Math.max(0, workingDays - absenceDaysOff);
    const theoretical = Math.round(adjustedWorkingDays * dailyTarget * 100) / 100;
    const doneForTarget = Math.round((ms.work_hours + ms.school_hours) * 100) / 100;
    monthly[monthStr] = {
      total_worked: Math.round(monthRows.reduce((s, r) => s + (r.total_worked || 0), 0) * 100) / 100,
      days: monthWorkRows.length,
      work_days: ms.work_days,
      school_days: ms.school_days,
      leave_days: ms.leave_days,
      mixed_days: ms.mixed_days,
      leave_day_count: ms.leave_day_count,
      work_hours: ms.work_hours,
      school_hours: ms.school_hours,
      leave_hours: ms.leave_hours,
      work_avg: ms.work_avg,
      activity_avg: ms.activity_avg,
      working_days: workingDays,
      adjusted_working_days: Math.round(adjustedWorkingDays * 100) / 100,
      theoretical,
      remaining: Math.round((theoretical - doneForTarget) * 100) / 100,
    };
  }

  const leaveByType = { leave: 0, holiday: 0, sick: 0, school: 0 };
  for (const e of rows) {
    const t = getType(e);
    if (t === 'leave') leaveByType.leave += (e.day_fraction != null ? e.day_fraction : 1);
    else if (t === 'holiday') leaveByType.holiday += (e.day_fraction != null ? e.day_fraction : 1);
    else if (t === 'sick') leaveByType.sick += (e.day_fraction != null ? e.day_fraction : 1);
    else if (t === 'school') leaveByType.school += 1;
    else if (t === 'mixed') leaveByType.leave += (e.day_fraction != null ? e.day_fraction : 0.5);
  }

  res.json({
    year: parseInt(year),
    total_worked: Math.round(total * 100) / 100,
    monthly,
    daily_target: dailyTarget,
    total_bonus: Math.round((totalBonus / 60) * 100) / 100,
    leave_by_type: leaveByType,
    ...summary,
  });
});

router.get('/settings', (req, res) => {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM settings').all();
  const settings = {};
  for (const row of rows) settings[row.key] = row.value;
  res.json(settings);
});

router.put('/settings', (req, res) => {
  const db = getDb();
  const { daily_target, weekly_target, start_credit } = req.body;

  if (daily_target !== undefined) db.prepare('UPDATE settings SET value = ? WHERE key = ?').run(String(daily_target), 'daily_target');
  if (weekly_target !== undefined) db.prepare('UPDATE settings SET value = ? WHERE key = ?').run(String(weekly_target), 'weekly_target');

  if (start_credit !== undefined) {
    db.prepare('UPDATE settings SET value = ? WHERE key = ?').run(String(start_credit), 'start_credit');
    // Recalculate all existing entries — use per-entry credit if present, else new global
    const entries = db.prepare('SELECT * FROM time_entries').all();
    const update = db.prepare("UPDATE time_entries SET total_worked = ?, updated_at = datetime('now', 'localtime') WHERE id = ?");
    for (const entry of entries) {
      const credit = entry.start_credit || start_credit;
      const total = calculateTotal(
        entry.start_morning, entry.end_morning,
        entry.start_afternoon, entry.end_afternoon,
        entry.break_minutes, credit
      );
      update.run(total, entry.id);
    }
  }

  const rows = db.prepare('SELECT * FROM settings').all();
  const settings = {};
  for (const row of rows) settings[row.key] = row.value;
  res.json(settings);
});

router.get('/advanced', (req, res) => {
  const db = getDb();
  const year = parseInt(req.query.year) || new Date().getFullYear();
  const dailyTarget = parseFloat(db.prepare('SELECT value FROM settings WHERE key = ?').get('daily_target')?.value || '7');

  const entries = db.prepare(
    'SELECT * FROM time_entries WHERE date >= ? AND date <= ? ORDER BY date ASC'
  ).all(`${year}-01-01`, `${year}-12-31`);

  const toMin = (t) => {
    if (!t) return null;
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
  };
  const fromMin = (m) => {
    if (m === null || m === undefined) return null;
    const h = Math.floor(m / 60);
    const mn = Math.round(m % 60);
    return `${String(h).padStart(2, '0')}:${String(mn).padStart(2, '0')}`;
  };

  const dayTotals = { 1: [], 2: [], 3: [], 4: [], 5: [] };
  const dayTotalsActivity = { 1: [], 2: [], 3: [], 4: [], 5: [] };
  let morningTotal = 0, afternoonTotal = 0;
  let arrivalMinutes = [], departureMinutes = [];
  let streaks = [];
  let currentStreak = 0;
  let lastDate = null;

  const dayNames = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

  for (const e of entries) {
    const dt = new Date(e.date + 'T12:00:00');
    const dow = dt.getDay();
    const t = getType(e);
    const workLike = (t === 'work' || t === 'mixed');
    const schoolLike = t === 'school';

    if ((workLike || schoolLike) && (e.total_worked || 0) > 0) {
      if (dow >= 1 && dow <= 5) {
        if (workLike) dayTotals[dow].push(e.total_worked);
        dayTotalsActivity[dow].push(e.total_worked);
      }

      if (e.start_morning && e.end_morning) {
        morningTotal += (toMin(e.end_morning) - toMin(e.start_morning)) - (e.break_minutes || 0);
      }
      if (e.start_afternoon && e.end_afternoon) {
        afternoonTotal += toMin(e.end_afternoon) - toMin(e.start_afternoon);
      }

      // arrival/departure only for real work days (not school, not full leave)
      if (workLike && e.start_morning) arrivalMinutes.push(toMin(e.start_morning));
      if (workLike && e.end_afternoon) departureMinutes.push(toMin(e.end_afternoon));
    }

    // Streak: consecutive weekdays with WORK (not leave/holiday). school counts as presence.
    const countsForStreak = (t === 'work' || t === 'mixed' || t === 'school') && (e.total_worked || 0) > 0 && dow !== 0 && dow !== 6;
    if (countsForStreak) {
      if (lastDate) {
        const prev = new Date(lastDate + 'T12:00:00');
        const cur = new Date(e.date + 'T12:00:00');
        const diff = Math.round((cur - prev) / 86400000);
        const prevDow = prev.getDay();
        if (diff === 1 || (diff === 3 && prevDow === 5)) {
          currentStreak++;
        } else {
          streaks.push(currentStreak);
          currentStreak = 1;
        }
      } else {
        currentStreak = 1;
      }
      lastDate = e.date;
    } else if (dow !== 0 && dow !== 6 && (t === 'leave' || t === 'holiday' || t === 'sick')) {
      // absence breaks streak
      if (currentStreak > 0) { streaks.push(currentStreak); currentStreak = 0; }
      lastDate = null;
    }
  }
  if (currentStreak > 0) streaks.push(currentStreak);
  const bestStreak = Math.max(...streaks, 0);

  // current streak (from end)
  let ongoing = 0;
  {
    const workEntries = entries.filter(e => {
      const t = getType(e); const dow = new Date(e.date + 'T12:00:00').getDay();
      return dow !== 0 && dow !== 6 && (t === 'work' || t === 'mixed' || t === 'school') && (e.total_worked || 0) > 0;
    });
    for (let i = workEntries.length - 1; i >= 0; i--) {
      if (i === workEntries.length - 1) { ongoing = 1; continue; }
      const cur = new Date(workEntries[i].date + 'T12:00:00');
      const next = new Date(workEntries[i + 1].date + 'T12:00:00'); // next in time (later)
      const diff = Math.round((next - cur) / 86400000);
      const curDow = cur.getDay();
      if (diff === 1 || (diff === 3 && curDow === 5)) ongoing++;
      else break;
    }
  }

  const dayOfWeekAverages = [];
  for (let d = 1; d <= 5; d++) {
    const vals = dayTotals[d];
    const valsAct = dayTotalsActivity[d];
    const avg = vals.length > 0 ? vals.reduce((s, v) => s + v, 0) / vals.length : 0;
    const avgAct = valsAct.length > 0 ? valsAct.reduce((s, v) => s + v, 0) / valsAct.length : 0;
    dayOfWeekAverages.push({
      day: d,
      label: dayNames[d],
      avg: Math.round(avg * 100) / 100,
      count: vals.length,
      total: Math.round(vals.reduce((s, v) => s + v, 0) * 100) / 100,
      avg_activity: Math.round(avgAct * 100) / 100,
      count_activity: valsAct.length,
    });
  }

  const monthlyTrend = [];
  const monthNames = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];
  for (let m = 1; m <= 12; m++) {
    const ms = String(m).padStart(2, '0');
    const monthRows = entries.filter(e => e.date.startsWith(`${year}-${ms}`));
    const sum = summarize(monthRows, dailyTarget);
    const numDays = new Date(year, m, 0).getDate();
    const workingDays = countWorkingDays(year, m, numDays);
    const absenceDaysOff = monthRows
      .filter(r => ['leave','holiday','sick'].includes(getType(r)))
      .reduce((s, r) => s + (r.day_fraction != null ? r.day_fraction : 1), 0);
    const adjustedWorkingDays = Math.max(0, workingDays - absenceDaysOff);
    const target = Math.round(adjustedWorkingDays * dailyTarget * 100) / 100;
    monthlyTrend.push({
      month: `${year}-${ms}`,
      label: monthNames[m - 1],
      total: Math.round(monthRows.reduce((s, e) => s + (e.total_worked || 0), 0) * 100) / 100,
      workingDays,
      target,
      work_hours: sum.work_hours,
      school_hours: sum.school_hours,
      leave_day_count: sum.leave_day_count,
      work_avg: sum.work_avg,
    });
  }

  const arrivalTimes = arrivalMinutes.filter(m => m !== null);
  const departureTimes = departureMinutes.filter(m => m !== null);
  const arrivalAvg = fromMin(arrivalTimes.length > 0
    ? Math.round(arrivalTimes.reduce((s, v) => s + v, 0) / arrivalTimes.length)
    : null);
  const departureAvg = fromMin(departureTimes.length > 0
    ? Math.round(departureTimes.reduce((s, v) => s + v, 0) / departureTimes.length)
    : null);

  const summary = summarize(entries, dailyTarget);
  const totalDays = entries.filter(e => (e.total_worked || 0) > 0).length;
  const totalHours = Math.round(entries.reduce((s, e) => s + (e.total_worked || 0), 0) * 100) / 100;
  const globalCredit = getGlobalCredit(db);
  const totalBonus = entries.reduce((s, e) => s + calcBonusMinutes(e, globalCredit), 0);

  // overtime based on work days only (enterprise)
  const theoretical = Math.round(dailyTarget * summary.work_days * 100) / 100;
  const overtimeTotal = Math.round((summary.work_hours - theoretical) * 100) / 100;

  // leave summary
  const leaveByType = { leave: 0, holiday: 0, sick: 0, school: 0 };
  for (const e of entries) {
    const t = getType(e);
    if (t === 'leave') leaveByType.leave += (e.day_fraction != null ? e.day_fraction : 1);
    else if (t === 'holiday') leaveByType.holiday += (e.day_fraction != null ? e.day_fraction : 1);
    else if (t === 'sick') leaveByType.sick += (e.day_fraction != null ? e.day_fraction : 1);
    else if (t === 'school') leaveByType.school += 1;
    else if (t === 'mixed') leaveByType.leave += (e.day_fraction != null ? e.day_fraction : 0.5);
  }

  res.json({
    totalDays,
    totalHours,
    avgDaily: summary.work_avg, // now = work average (enterprise)
    avgActivity: summary.activity_avg,
    dayOfWeekAverages,
    monthlyTrend,
    morningTotal: Math.round((morningTotal / 60) * 100) / 100,
    afternoonTotal: Math.round((afternoonTotal / 60) * 100) / 100,
    arrivalAvg,
    departureAvg,
    currentStreak: ongoing,
    bestStreak,
    totalBonus: Math.round((totalBonus / 60) * 100) / 100,
    overtimeTotal,
    ...summary,
    leave_by_type: leaveByType,
  });
});

function countWorkingDays(year, month, numDays) {
  let count = 0;
  for (let d = 1; d <= numDays; d++) {
    const day = new Date(year, month - 1, d).getDay();
    if (day !== 0 && day !== 6) count++;
  }
  return count;
}

export default router;
