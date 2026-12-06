import Database from 'better-sqlite3';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.DB_PATH || join(__dirname, '..', 'zeit.db');
const dbDir = dirname(dbPath);
if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true });

let db;
export function getDb() {
  if (!db) {
    db = new Database(dbPath);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    initDb();
  }
  return db;
}

function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS time_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL UNIQUE,
      start_morning TEXT,
      end_morning TEXT,
      start_afternoon TEXT,
      end_afternoon TEXT,
      break_minutes INTEGER DEFAULT 0,
      total_worked REAL DEFAULT 0,
      comment TEXT DEFAULT '',
      source TEXT DEFAULT 'manual',
      start_credit TEXT,
      entry_type TEXT DEFAULT 'work',
      day_fraction REAL DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now', 'localtime')),
      updated_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );
  `);

  // Migration: add columns if missing (existing databases)
  for (const col of ['start_credit TEXT', "entry_type TEXT DEFAULT 'work'", 'day_fraction REAL DEFAULT 1']) {
    try { db.exec(`ALTER TABLE time_entries ADD COLUMN ${col}`); } catch (e) { /* exists */ }
  }

  const hasTarget = db.prepare('SELECT value FROM settings WHERE key = ?').get('daily_target');
  if (!hasTarget) {
    db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)').run('daily_target', '7.0');
    db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)').run('weekly_target', '35.0');
    db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)').run('start_credit', '08:00');
  } else {
    // Ensure start_credit exists in settings for upgraded databases
    const hasCredit = db.prepare('SELECT value FROM settings WHERE key = ?').get('start_credit');
    if (!hasCredit) {
      db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)').run('start_credit', '08:00');
    }
  }

  backfillEntryTypes();
}

function classifyEntry(comment) {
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
  const isLeave = /conges|(\bcp\b)|\brtt\b|absence/i.test(cn);
  const isSchool = /ecole|formation|stage/i.test(cn);
  const isHoliday = /jour de l.?an|paques|ascension|pentecote|toussaint|armistice|assomption|fete du travail|victoire|noel|ferie/.test(cn);
  const isSick = /maladie|arret/.test(cn);
  const hasRealBadge = /badgeage r[ée]el/i.test(c);

  if ((isLeave || isSick) && hasRealBadge) return { entry_type: 'mixed', day_fraction: dayFraction };
  if (isLeave) return { entry_type: 'leave', day_fraction: dayFraction };
  if (isSick) return { entry_type: 'sick', day_fraction: dayFraction };
  if (isSchool) return { entry_type: 'school', day_fraction: 1 };
  if (isHoliday) return { entry_type: 'holiday', day_fraction: 1 };
  return { entry_type: 'work', day_fraction: 1 };
}

function backfillEntryTypes() {
  const rows = db.prepare("SELECT id, comment, entry_type, day_fraction, total_worked FROM time_entries").all();
  const upd = db.prepare("UPDATE time_entries SET entry_type = ?, day_fraction = ? WHERE id = ?");
  const tx = db.transaction((items) => {
    for (const r of items) {
      const cls = classifyEntry(r.comment);
      // Always reclassify when default 'work' so we fix existing data; but don't clobber explicit manual choices later.
      // Heuristic: if current is null/undefined or 'work' or same as computed, update.
      const current = r.entry_type || 'work';
      if (current === 'work' || current === null) {
        upd.run(cls.entry_type, cls.day_fraction, r.id);
      } else {
        // still fix fraction for known absence types
        if ((current === 'leave' || current === 'sick' || current === 'mixed') && cls.day_fraction !== 1) {
          upd.run(current, cls.day_fraction, r.id);
        }
      }
    }
  });
  tx(rows);
}

export function classifyEntryType(comment) {
  return classifyEntry(comment);
}
