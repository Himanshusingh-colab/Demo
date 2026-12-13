// db.js — the DATABASE. Uses SQLite, which is built into Node (no install needed).
// All data is saved in one file: server/data.db
//
// Tables:
//   bookings       — one row per customer booking
//   booking_notes  — history / notes your team adds to a booking
//   staff          — team members who can log in (role: admin | technician)
//   sessions       — who is currently logged in

import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'

const dbPath = process.env.DB_PATH || fileURLToPath(new URL('./data.db', import.meta.url))
export const db = new DatabaseSync(dbPath)

db.exec(`
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS bookings (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    code           TEXT UNIQUE,              -- booking ID shown to customer, e.g. KSC-0007
    name           TEXT NOT NULL,
    phone          TEXT NOT NULL,
    area           TEXT NOT NULL,
    address        TEXT DEFAULT '',
    service        TEXT NOT NULL,
    preferred_date TEXT DEFAULT '',
    message        TEXT DEFAULT '',
    status         TEXT NOT NULL DEFAULT 'new',  -- new | assigned | in_progress | pending | completed | cancelled
    assigned_to    TEXT DEFAULT '',             -- technician's name (for display)
    technician_id  INTEGER REFERENCES staff(id) ON DELETE SET NULL,
    created_at     TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at     TEXT NOT NULL DEFAULT (datetime('now')),
    closed_at      TEXT
  );

  CREATE TABLE IF NOT EXISTS booking_notes (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    author     TEXT NOT NULL,
    note       TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS staff (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    email         TEXT UNIQUE NOT NULL,  -- used to log in (always lowercase)
    name          TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role          TEXT NOT NULL DEFAULT 'admin'  -- admin | technician
  );

  -- Emailed one-time codes for resetting a password (one active code per person)
  CREATE TABLE IF NOT EXISTS password_resets (
    staff_id   INTEGER PRIMARY KEY REFERENCES staff(id) ON DELETE CASCADE,
    code_hash  TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    attempts   INTEGER NOT NULL DEFAULT 0,
    sent_at    TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token      TEXT PRIMARY KEY,
    staff_id   INTEGER NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL
  );
`)

// ---------- Upgrades for databases created before technicians existed ----------
const hasColumn = (table, col) => db.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === col)

// Team members used to log in with a username; now they log in with their email
if (hasColumn('staff', 'username')) {
  db.exec('ALTER TABLE staff RENAME COLUMN username TO email')
}
if (!hasColumn('staff', 'role')) {
  db.exec("ALTER TABLE staff ADD COLUMN role TEXT NOT NULL DEFAULT 'admin'")
}
if (!hasColumn('bookings', 'technician_id')) {
  db.exec('ALTER TABLE bookings ADD COLUMN technician_id INTEGER REFERENCES staff(id) ON DELETE SET NULL')
}

db.exec(`
  -- Old status names → new ones
  UPDATE bookings SET status = 'assigned'  WHERE status = 'confirmed';
  UPDATE bookings SET status = 'completed' WHERE status = 'closed';

  -- Link bookings whose technician was typed as a name to that technician's account
  UPDATE bookings SET technician_id = (
    SELECT id FROM staff WHERE role = 'technician' AND lower(staff.name) = lower(trim(bookings.assigned_to))
  )
  WHERE technician_id IS NULL AND trim(assigned_to) != ''
    AND EXISTS (SELECT 1 FROM staff WHERE role = 'technician' AND lower(staff.name) = lower(trim(bookings.assigned_to)));

  -- A new booking that already has a technician is 'assigned'
  UPDATE bookings SET status = 'assigned' WHERE status = 'new' AND technician_id IS NOT NULL;
`)
