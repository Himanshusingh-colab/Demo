// index.js — the BACKEND SERVER (Express).
//
//   Public (website):   POST /api/bookings              → customer books a service, gets a booking ID
//   Team (login only):  POST /api/auth/login (email + password) | logout, GET /api/auth/me
//                       POST /api/auth/forgot            → email a 6-digit reset code (OTP)
//                       POST /api/auth/reset             → code + new password → password changed
//                       GET  /api/staff                  → list team members (admin only)
//                       POST /api/staff/:id/send-reset   → email a reset code to a team member (admin only)
//                       GET  /api/technicians            → list of technicians (admin only)
//                       GET  /api/bookings               → list (filter by status, search)
//                       GET  /api/bookings/:id           → one booking + its notes
//                       PATCH /api/bookings/:id          → change status / assigned technician
//                       POST /api/bookings/:id/notes     → add a note
//
//   Admins see and manage every booking.
//   Technicians only see bookings assigned to them, and can only set them to
//   In progress / Pending / Completed.
//
// Run with:  npm run server   (listens on http://localhost:3001)

import express from 'express'
import { fileURLToPath } from 'node:url'
import { db } from './db.js'
import {
  COOKIE_NAME, MIN_PASSWORD_LENGTH, OTP_RESEND_SECONDS, cancelResetCode, createResetCode, createSession, ensureAdminFromEnv,
  deleteSession, parseCookies, requireAdmin, requireStaff, setPassword, useResetCode, verifyPassword,
} from './auth.js'
import { checkMail, maskEmail, sendMail } from './mailer.js'

const app = express()
const PORT = process.env.PORT || 3001
const isProd = process.env.NODE_ENV === 'production'

// On Render (and most hosts) visitors reach us through one proxy in front of the app.
// Trusting it makes req.ip the visitor's real address, so login and reset-code limits
// apply per visitor instead of to everyone at once.
app.set('trust proxy', 1)

app.use(express.json({ limit: '20kb' }))
app.use(parseCookies)

const SERVICES = ['cleaning', 'checkup', 'inverter', 'repair', 'amc']
const STATUSES = ['new', 'assigned', 'in_progress', 'pending', 'completed', 'cancelled']
const FINISHED = ['completed', 'cancelled']
const TECHNICIAN_STATUSES = ['in_progress', 'pending', 'completed'] // what a technician may set

const clean = (v, max = 300) => String(v ?? '').trim().slice(0, max)

// ---------- PUBLIC: customer books a service ----------
app.post('/api/bookings', (req, res) => {
  const b = {
    name: clean(req.body.name, 100),
    phone: clean(req.body.phone, 15),
    area: clean(req.body.area, 120),
    address: clean(req.body.address, 300),
    service: clean(req.body.service, 20),
    preferred_date: clean(req.body.preferred_date, 10),
    message: clean(req.body.message, 1000),
  }
  if (!b.name || !b.area) return res.status(400).json({ error: 'Name and area are required.' })
  if (!/^\d{10}$/.test(b.phone)) return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' })
  if (!SERVICES.includes(b.service)) return res.status(400).json({ error: 'Please choose a service.' })

  const result = db.prepare(`
    INSERT INTO bookings (name, phone, area, address, service, preferred_date, message)
    VALUES (:name, :phone, :area, :address, :service, :preferred_date, :message)`).run(b)

  // Booking ID like KSC-0001, based on the row number
  const id = Number(result.lastInsertRowid)
  const code = `KSC-${String(id).padStart(4, '0')}`
  db.prepare('UPDATE bookings SET code = ? WHERE id = ?').run(code, id)

  res.status(201).json({ code })
})

// ---------- TEAM LOGIN ----------
// Simple brute-force protection: max 10 failed logins per IP per 15 minutes
const failed = new Map()
app.post('/api/auth/login', (req, res) => {
  const ip = req.ip
  const rec = failed.get(ip)
  if (rec && rec.count >= 10 && Date.now() - rec.first < 15 * 60e3) {
    return res.status(429).json({ error: 'Too many attempts. Try again in 15 minutes.' })
  }

  const email = clean(req.body.email, 254).toLowerCase()
  const staff = db.prepare('SELECT * FROM staff WHERE email = ?').get(email)
  if (!staff || !verifyPassword(String(req.body.password ?? ''), staff.password_hash)) {
    const r = rec && Date.now() - rec.first < 15 * 60e3 ? rec : { count: 0, first: Date.now() }
    r.count++
    failed.set(ip, r)
    return res.status(401).json({ error: 'Wrong email or password.' })
  }
  failed.delete(ip)

  const { token, maxAge } = createSession(staff.id)
  res.cookie(COOKIE_NAME, token, { httpOnly: true, sameSite: 'strict', secure: isProd, maxAge })
  res.json({ id: staff.id, email: staff.email, name: staff.name, role: staff.role })
})

app.post('/api/auth/logout', (req, res) => {
  if (req.cookies[COOKIE_NAME]) deleteSession(req.cookies[COOKIE_NAME])
  res.clearCookie(COOKIE_NAME)
  res.json({ ok: true })
})

app.get('/api/auth/me', requireStaff, (req, res) => res.json(req.staff))

// ---------- PASSWORDS (always reset with a code emailed to the team member) ----------
const passwordProblem = (pw) =>
  pw.length < MIN_PASSWORD_LENGTH ? `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`
    : pw.length > 200 ? 'Password is too long.'
      : ''

// Email a 6-digit reset code. Returns false if one was sent less than a minute ago.
async function emailResetCode(staff) {
  const code = createResetCode(staff.id)
  if (!code) return false
  try {
    await sendMail({
      to: staff.email,
      subject: `${code} is your password reset code`,
      text: `Hi ${staff.name},\n\n`
        + `Your code to reset your Kaushiki Solar Care team password is:\n\n    ${code}\n\n`
        + 'It works once and expires in 10 minutes.\n'
        + 'If you did not ask for this, ignore this email. Your password will stay the same.\n',
    })
  } catch (err) {
    cancelResetCode(staff.id)
    throw err
  }
  return true
}

// Max 5 code requests per IP address per 15 minutes
const codeRequests = new Map()
function tooManyCodeRequests(ip) {
  const r = codeRequests.get(ip)
  if (!r || Date.now() - r.first > 15 * 60e3) {
    codeRequests.set(ip, { count: 1, first: Date.now() })
    return false
  }
  return ++r.count > 5
}

// "Forgot password" / "Change my password": email me a code.
// Always gives the same answer, so nobody can use it to find out which emails have accounts.
app.post('/api/auth/forgot', async (req, res) => {
  if (tooManyCodeRequests(req.ip)) return res.status(429).json({ error: 'Too many requests. Try again in 15 minutes.' })
  const staff = db.prepare('SELECT id, email, name FROM staff WHERE email = ?')
    .get(clean(req.body.email, 254).toLowerCase())
  if (!staff) {
    // Logged for the owner only; the visitor gets the same answer either way
    console.log(`Reset code requested for ${maskEmail(clean(req.body.email, 254))} — no team account has this email, nothing sent`)
  } else {
    try {
      const sent = await emailResetCode(staff)
      console.log(sent
        ? `Reset code emailed to ${maskEmail(staff.email)}`
        : `Reset code for ${maskEmail(staff.email)} not sent — one was sent less than ${OTP_RESEND_SECONDS} seconds ago`)
    } catch (err) {
      console.error('Could not send reset email:', err.message)
      return res.status(500).json({ error: 'Could not send the email right now. Please try again later.' })
    }
  }
  res.json({ ok: true, resendSeconds: OTP_RESEND_SECONDS })
})

// Enter the emailed code + a new password
app.post('/api/auth/reset', (req, res) => {
  const staff = db.prepare('SELECT id FROM staff WHERE email = ?').get(clean(req.body.email, 254).toLowerCase())
  const next = String(req.body.newPassword ?? '')
  const problem = passwordProblem(next)
  if (problem) return res.status(400).json({ error: problem })
  if (!staff || !useResetCode(staff.id, clean(req.body.code, 10))) {
    return res.status(400).json({ error: 'That code is wrong or has expired. Ask for a new code.' })
  }

  // Logged out on every device — except this one, if they changed their own password while logged in
  const token = req.cookies[COOKIE_NAME]
  const session = token && db.prepare('SELECT staff_id FROM sessions WHERE token = ?').get(token)
  setPassword(staff.id, next, session?.staff_id === staff.id ? token : '')
  res.json({ ok: true })
})

// Admin: list every team member
app.get('/api/staff', requireStaff, requireAdmin, (_req, res) => {
  res.json(db.prepare('SELECT id, email, name, role FROM staff ORDER BY role, name').all())
})

// Admin: email a reset code to a team member (e.g. they forgot their password)
app.post('/api/staff/:id/send-reset', requireStaff, requireAdmin, async (req, res) => {
  const staff = db.prepare('SELECT id, email, name FROM staff WHERE id = ?').get(Number(req.params.id))
  if (!staff) return res.status(404).json({ error: 'Team member not found.' })
  try {
    if (!(await emailResetCode(staff))) {
      return res.status(429).json({ error: `A code was just sent. Wait ${OTP_RESEND_SECONDS} seconds before sending another.` })
    }
    console.log(`Reset code emailed to ${maskEmail(staff.email)} (sent by an admin)`)
  } catch (err) {
    console.error('Could not send reset email:', err.message)
    return res.status(500).json({ error: 'Could not send the email right now. Please try again later.' })
  }
  res.json({ ok: true })
})

// ---------- TEAM: view & manage bookings ----------
app.get('/api/technicians', requireStaff, requireAdmin, (_req, res) => {
  res.json(db.prepare("SELECT id, email, name FROM staff WHERE role = 'technician' ORDER BY name").all())
})

// Technicians only ever see their own jobs
const isTech = (staff) => staff.role === 'technician'

app.get('/api/bookings', requireStaff, (req, res) => {
  const status = clean(req.query.status, 20) // 'open' | 'all' | one of STATUSES
  const q = `%${clean(req.query.q, 100)}%`

  const params = { q }
  let where = '1=1'
  if (status === 'open' || !status) where = "status NOT IN ('completed','cancelled')"
  else if (STATUSES.includes(status)) {
    where = 'status = :status'
    params.status = status
  }

  let mine = '1=1'
  if (isTech(req.staff)) {
    mine = 'technician_id = :me'
    params.me = req.staff.id
  }

  const rows = db.prepare(`
    SELECT * FROM bookings
    WHERE ${where} AND ${mine} AND (name LIKE :q OR phone LIKE :q OR code LIKE :q OR area LIKE :q)
    ORDER BY id DESC LIMIT 500`).all(params)

  const countParams = isTech(req.staff) ? { me: req.staff.id } : {}
  const counts = Object.fromEntries(
    db.prepare(`SELECT status, COUNT(*) n FROM bookings WHERE ${mine} GROUP BY status`)
      .all(countParams).map((r) => [r.status, r.n]),
  )
  res.json({ bookings: rows, counts })
})

function getBooking(id) {
  const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(id)
  if (!booking) return null
  booking.notes = db.prepare('SELECT * FROM booking_notes WHERE booking_id = ? ORDER BY id DESC').all(id)
  return booking
}

// Returns the booking row if this staff member may see it, otherwise sends 404
function findVisible(req, res) {
  const row = db.prepare('SELECT * FROM bookings WHERE id = ?').get(Number(req.params.id))
  if (!row || (isTech(req.staff) && row.technician_id !== req.staff.id)) {
    res.status(404).json({ error: 'Booking not found.' })
    return null
  }
  return row
}

app.get('/api/bookings/:id', requireStaff, (req, res) => {
  const row = findVisible(req, res)
  if (row) res.json(getBooking(row.id))
})

app.patch('/api/bookings/:id', requireStaff, (req, res) => {
  const old = findVisible(req, res)
  if (!old) return
  const id = old.id

  let status = req.body.status !== undefined ? clean(req.body.status, 20) : old.status
  let technicianId = old.technician_id
  let assigned = old.assigned_to

  if (isTech(req.staff)) {
    if (req.body.technician_id !== undefined) return res.status(403).json({ error: 'Only admins can reassign jobs.' })
    if (FINISHED.includes(old.status)) return res.status(400).json({ error: 'This job is already finished.' })
    if (status !== old.status && !TECHNICIAN_STATUSES.includes(status)) {
      return res.status(403).json({ error: 'You can only set In progress, Pending or Completed.' })
    }
  } else if (req.body.technician_id !== undefined) {
    // Admin assigns (or un-assigns with null) a technician
    if (req.body.technician_id === null || req.body.technician_id === '') {
      technicianId = null
      assigned = ''
      if (req.body.status === undefined && status === 'assigned') status = 'new'
    } else {
      const tech = db.prepare("SELECT id, name FROM staff WHERE id = ? AND role = 'technician'")
        .get(Number(req.body.technician_id))
      if (!tech) return res.status(400).json({ error: 'Technician not found.' })
      technicianId = tech.id
      assigned = tech.name
      if (req.body.status === undefined && status === 'new') status = 'assigned'
    }
  }

  if (!STATUSES.includes(status)) return res.status(400).json({ error: 'Invalid status.' })
  if (status !== 'new' && status !== 'cancelled' && !technicianId) {
    return res.status(400).json({ error: 'Assign a technician first.' })
  }

  const isClosing = FINISHED.includes(status)
  db.prepare(`
    UPDATE bookings SET status = ?, technician_id = ?, assigned_to = ?, updated_at = datetime('now'),
      closed_at = CASE WHEN ? THEN COALESCE(closed_at, datetime('now')) ELSE NULL END
    WHERE id = ?`).run(status, technicianId, assigned, isClosing ? 1 : 0, id)

  // Automatically log what changed, so the team sees the full history
  const addNote = db.prepare('INSERT INTO booking_notes (booking_id, author, note) VALUES (?, ?, ?)')
  if (technicianId !== old.technician_id) addNote.run(id, req.staff.name, `Assigned to: ${assigned || '(nobody)'}`)
  if (status !== old.status) addNote.run(id, req.staff.name, `Status changed: ${old.status} → ${status}`)

  res.json(getBooking(id))
})

app.post('/api/bookings/:id/notes', requireStaff, (req, res) => {
  const row = findVisible(req, res)
  if (!row) return
  const id = row.id
  const note = clean(req.body.note, 2000)
  if (!note) return res.status(400).json({ error: 'Note is empty.' })

  db.prepare('INSERT INTO booking_notes (booking_id, author, note) VALUES (?, ?, ?)').run(id, req.staff.name, note)
  db.prepare("UPDATE bookings SET updated_at = datetime('now') WHERE id = ?").run(id)
  res.status(201).json(getBooking(id))
})

// ---------- PRODUCTION: also serve the built React site ----------
if (isProd) {
  const dist = fileURLToPath(new URL('../dist', import.meta.url))
  app.use(express.static(dist))
  app.get(/^(?!\/api).*/, (_req, res) => res.sendFile('index.html', { root: dist }))
}

ensureAdminFromEnv()

app.listen(PORT, () => {
  console.log(`API server running on http://localhost:${PORT}`)
  checkMail()
})
