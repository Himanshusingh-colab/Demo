// index.js — the BACKEND SERVER (Express).
//
//   Public (website):   POST /api/bookings              → customer books a service, gets a booking ID
//   Team (login only):  POST /api/auth/login | logout, GET /api/auth/me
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
  COOKIE_NAME, createSession, deleteSession, parseCookies, requireAdmin, requireStaff, verifyPassword,
} from './auth.js'

const app = express()
const PORT = process.env.PORT || 3001
const isProd = process.env.NODE_ENV === 'production'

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

  const username = clean(req.body.username, 50).toLowerCase()
  const staff = db.prepare('SELECT * FROM staff WHERE username = ?').get(username)
  if (!staff || !verifyPassword(String(req.body.password ?? ''), staff.password_hash)) {
    const r = rec && Date.now() - rec.first < 15 * 60e3 ? rec : { count: 0, first: Date.now() }
    r.count++
    failed.set(ip, r)
    return res.status(401).json({ error: 'Wrong username or password.' })
  }
  failed.delete(ip)

  const { token, maxAge } = createSession(staff.id)
  res.cookie(COOKIE_NAME, token, { httpOnly: true, sameSite: 'strict', secure: isProd, maxAge })
  res.json({ id: staff.id, username: staff.username, name: staff.name, role: staff.role })
})

app.post('/api/auth/logout', (req, res) => {
  if (req.cookies[COOKIE_NAME]) deleteSession(req.cookies[COOKIE_NAME])
  res.clearCookie(COOKIE_NAME)
  res.json({ ok: true })
})

app.get('/api/auth/me', requireStaff, (req, res) => res.json(req.staff))

// ---------- TEAM: view & manage bookings ----------
app.get('/api/technicians', requireStaff, requireAdmin, (_req, res) => {
  res.json(db.prepare("SELECT id, username, name FROM staff WHERE role = 'technician' ORDER BY name").all())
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

app.listen(PORT, () => console.log(`API server running on http://localhost:${PORT}`))
