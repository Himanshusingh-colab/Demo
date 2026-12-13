// auth.js — passwords and login sessions.
// Passwords are never stored as plain text: we store a salted scrypt hash.

import crypto from 'node:crypto'
import { db } from './db.js'

const SESSION_DAYS = 7
export const COOKIE_NAME = 'ksc_session'

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex')
  const hash = crypto.scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${hash}`
}

export function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':')
  const test = crypto.scryptSync(password, salt, 64)
  return crypto.timingSafeEqual(test, Buffer.from(hash, 'hex'))
}

export const MIN_PASSWORD_LENGTH = 8

// Simple check: something@something.something, no spaces
export const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 254

// Save a new password and log that person out everywhere,
// except the session in keepToken (so you stay logged in after changing your own).
export function setPassword(staffId, password, keepToken = '') {
  db.prepare('UPDATE staff SET password_hash = ? WHERE id = ?').run(hashPassword(password), staffId)
  db.prepare('DELETE FROM sessions WHERE staff_id = ? AND token != ?').run(staffId, keepToken)
}

// ---------- Admin from environment settings ----------
// If ADMIN_EMAIL and ADMIN_PASSWORD are set (e.g. on Render), make sure that admin exists.
// Useful where the database can be wiped (a host's free plan with no disk), or to create the
// first admin on a host without a terminal. An existing account is left as it is, so a
// password changed in the panel keeps working until the database is wiped.
export function ensureAdminFromEnv() {
  const email = String(process.env.ADMIN_EMAIL ?? '').trim().toLowerCase()
  const password = String(process.env.ADMIN_PASSWORD ?? '')
  const name = String(process.env.ADMIN_NAME ?? '').trim() || 'Admin'
  if (!email && !password) return
  const masked = email.replace(/^(.{0,2})[^@]*/, '$1***')
  if (!isEmail(email)) return console.log('❌ Admin setup: ADMIN_EMAIL is not a valid email address.')
  if (password.length < MIN_PASSWORD_LENGTH) {
    return console.log(`❌ Admin setup: ADMIN_PASSWORD must be at least ${MIN_PASSWORD_LENGTH} characters.`)
  }
  if (db.prepare('SELECT 1 FROM staff WHERE email = ?').get(email)) {
    return console.log(`Admin setup: ${masked} already exists, left unchanged.`)
  }
  db.prepare("INSERT INTO staff (email, name, password_hash, role) VALUES (?, ?, ?, 'admin')").run(email, name, hashPassword(password))
  console.log(`✅ Admin setup: created admin ${masked} (${name}) from ADMIN_EMAIL / ADMIN_PASSWORD.`)
}

// ---------- Password reset codes (OTP) ----------
// A 6-digit code is emailed to the team member. Only a hash of it is stored.
// It works once, for 10 minutes, and is cancelled after 5 wrong tries.
const OTP_MINUTES = 10
const OTP_MAX_TRIES = 5
export const OTP_RESEND_SECONDS = 60
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex')

// Returns a new code, or null if one was sent less than a minute ago
export function createResetCode(staffId) {
  const last = db.prepare('SELECT sent_at FROM password_resets WHERE staff_id = ?').get(staffId)
  if (last && Date.now() - new Date(last.sent_at) < OTP_RESEND_SECONDS * 1000) return null

  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0')
  db.prepare(`
    INSERT INTO password_resets (staff_id, code_hash, expires_at, attempts, sent_at) VALUES (?, ?, ?, 0, ?)
    ON CONFLICT(staff_id) DO UPDATE SET
      code_hash = excluded.code_hash, expires_at = excluded.expires_at, attempts = 0, sent_at = excluded.sent_at`)
    .run(staffId, sha256(code), new Date(Date.now() + OTP_MINUTES * 60e3).toISOString(), new Date().toISOString())
  return code
}

export function cancelResetCode(staffId) {
  db.prepare('DELETE FROM password_resets WHERE staff_id = ?').run(staffId)
}

// True if the code is right (and uses it up); false otherwise
export function useResetCode(staffId, code) {
  const row = db.prepare('SELECT * FROM password_resets WHERE staff_id = ?').get(staffId)
  if (!row) return false
  if (new Date(row.expires_at) < new Date() || row.attempts >= OTP_MAX_TRIES) {
    cancelResetCode(staffId)
    return false
  }
  const ok = crypto.timingSafeEqual(Buffer.from(sha256(String(code).trim())), Buffer.from(row.code_hash))
  if (ok) cancelResetCode(staffId)
  else db.prepare('UPDATE password_resets SET attempts = attempts + 1 WHERE staff_id = ?').run(staffId)
  return ok
}

export function createSession(staffId) {
  const token = crypto.randomBytes(32).toString('hex')
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5).toISOString()
  db.prepare('INSERT INTO sessions (token, staff_id, expires_at) VALUES (?, ?, ?)').run(token, staffId, expires)
  return { token, maxAge: SESSION_DAYS * 864e5 }
}

export function deleteSession(token) {
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token)
}

// Express middleware: only lets logged-in staff through
export function requireStaff(req, res, next) {
  const token = req.cookies[COOKIE_NAME]
  const row = token && db.prepare(`
    SELECT staff.id, staff.email, staff.name, staff.role, sessions.expires_at
    FROM sessions JOIN staff ON staff.id = sessions.staff_id
    WHERE sessions.token = ?`).get(token)

  if (!row || new Date(row.expires_at) < new Date()) {
    return res.status(401).json({ error: 'Please log in.' })
  }
  req.staff = { id: row.id, email: row.email, name: row.name, role: row.role }
  next()
}

// Express middleware (use after requireStaff): only admins get through
export function requireAdmin(req, res, next) {
  if (req.staff.role !== 'admin') return res.status(403).json({ error: 'Only admins can do this.' })
  next()
}

// Tiny cookie parser so we don't need another package
export function parseCookies(req, _res, next) {
  req.cookies = Object.fromEntries(
    (req.headers.cookie || '').split(';').filter(Boolean).map((c) => {
      const i = c.indexOf('=')
      return [c.slice(0, i).trim(), decodeURIComponent(c.slice(i + 1).trim())]
    }),
  )
  next()
}
