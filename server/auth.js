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
    SELECT staff.id, staff.username, staff.name, staff.role, sessions.expires_at
    FROM sessions JOIN staff ON staff.id = sessions.staff_id
    WHERE sessions.token = ?`).get(token)

  if (!row || new Date(row.expires_at) < new Date()) {
    return res.status(401).json({ error: 'Please log in.' })
  }
  req.staff = { id: row.id, username: row.username, name: row.name, role: row.role }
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
