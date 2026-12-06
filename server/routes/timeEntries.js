import { Router } from 'express';
import { getDb, classifyEntryType } from '../db.js';
import { parseEureciaTimesheet, calculateTotal } from '../parser.js';

const router = Router();

router.get('/', (req, res) => {
  const db = getDb();
  const { start, end, limit } = req.query;
  let sql = 'SELECT * FROM time_entries';
  const params = [];
  const conditions = [];

  if (start) { conditions.push('date >= ?'); params.push(start); }
  if (end) { conditions.push('date <= ?'); params.push(end); }

  if (conditions.length > 0) {
    sql += ' WHERE ' + conditions.join(' AND ');
  }

  sql += ' ORDER BY date DESC';

  if (limit) {
    sql += ' LIMIT ?';
    params.push(parseInt(limit));
  }

  const rows = db.prepare(sql).all(...params);
  res.json(rows);
});

router.get('/:date', (req, res) => {
  const db = getDb();
  const row = db.prepare('SELECT * FROM time_entries WHERE date = ?').get(req.params.date);
  if (!row) return res.status(404).json({ error: 'not found' });
  res.json(row);
});

router.post('/', (req, res) => {
  const db = getDb();
  const { date, start_morning, end_morning, start_afternoon, end_afternoon, break_minutes, comment, source, start_credit, entry_type, day_fraction } = req.body;

  if (!date) return res.status(400).json({ error: 'date is required' });

  const globalCredit = db.prepare('SELECT value FROM settings WHERE key = ?').get('start_credit')?.value;
  const credit = start_credit || globalCredit;
  const total = calculateTotal(start_morning, end_morning, start_afternoon, end_afternoon, break_minutes || 0, credit);
  const cls = (entry_type && ['work','leave','school','holiday','sick','mixed'].includes(entry_type))
    ? { entry_type, day_fraction: day_fraction ?? 1 }
    : classifyEntryType(comment || '');

  const existing = db.prepare('SELECT id FROM time_entries WHERE date = ?').get(date);

  if (existing) {
    db.prepare(`UPDATE time_entries SET
      start_morning = ?, end_morning = ?, start_afternoon = ?, end_afternoon = ?,
      break_minutes = ?, total_worked = ?, comment = ?, source = ?, start_credit = ?,
      entry_type = ?, day_fraction = ?,
      updated_at = datetime('now', 'localtime')
      WHERE date = ?`).run(
      start_morning || null, end_morning || null,
      start_afternoon || null, end_afternoon || null,
      break_minutes || 0, total, comment || '', source || 'manual',
      start_credit || null, cls.entry_type, cls.day_fraction, date
    );
    const updated = db.prepare('SELECT * FROM time_entries WHERE date = ?').get(date);
    res.json(updated);
  } else {
    const result = db.prepare(`INSERT INTO time_entries
      (date, start_morning, end_morning, start_afternoon, end_afternoon, break_minutes, total_worked, comment, source, start_credit, entry_type, day_fraction)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
      date, start_morning || null, end_morning || null,
      start_afternoon || null, end_afternoon || null,
      break_minutes || 0, total, comment || '', source || 'manual',
      start_credit || null, cls.entry_type, cls.day_fraction
    );
    const created = db.prepare('SELECT * FROM time_entries WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(created);
  }
});

router.delete('/:date', (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM time_entries WHERE date = ?').run(req.params.date);
  res.json({ ok: true });
});

router.post('/parse-paste', (req, res) => {
  const { text } = req.body;
  if (!text) return res.status(400).json({ error: 'text is required' });
  try {
    const entries = parseEureciaTimesheet(text);
    const results = [];
    const db = getDb();
    const globalCredit = db.prepare('SELECT value FROM settings WHERE key = ?').get('start_credit')?.value;
    const getExisting = db.prepare('SELECT start_credit FROM time_entries WHERE date = ?');
    for (const entry of entries) {
      if (entry.date) {
        const existing = getExisting.get(entry.date);
        const existingCredit = existing?.start_credit || null;
        const credit = existingCredit || globalCredit;
        const total = calculateTotal(
          entry.start_morning, entry.end_morning,
          entry.start_afternoon, entry.end_afternoon, 0, credit
        );
        results.push({ ...entry, total_worked: total, existing_credit: existingCredit });
      }
    }
    res.json(results);
  } catch (e) {
    res.status(400).json({ error: 'parse error: ' + e.message });
  }
});

router.post('/batch-save', (req, res) => {
  const db = getDb();
  const { entries } = req.body;
  if (!entries || !entries.length) return res.status(400).json({ error: 'entries required' });

  const globalCredit = db.prepare('SELECT value FROM settings WHERE key = ?').get('start_credit')?.value;

  const insert = db.prepare(`INSERT OR REPLACE INTO time_entries
    (date, start_morning, end_morning, start_afternoon, end_afternoon, break_minutes, total_worked, comment, source, start_credit, entry_type, day_fraction)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);

  const tx = db.transaction((items) => {
    for (const item of items) {
      const credit = item.start_credit || globalCredit;
      const total = calculateTotal(
        item.start_morning, item.end_morning,
        item.start_afternoon, item.end_afternoon, item.break_minutes || 0, credit
      );
      const cls = (item.entry_type && ['work','leave','school','holiday','sick','mixed'].includes(item.entry_type))
        ? { entry_type: item.entry_type, day_fraction: item.day_fraction ?? 1 }
        : classifyEntryType(item.comment || '');
      insert.run(
        item.date, item.start_morning || null, item.end_morning || null,
        item.start_afternoon || null, item.end_afternoon || null,
        item.break_minutes || 0, total, item.comment || '', item.source || 'paste',
        item.start_credit || null,
        cls.entry_type, cls.day_fraction
      );
    }
  });

  tx(entries);
  res.json({ ok: true, count: entries.length });
});

export default router;
