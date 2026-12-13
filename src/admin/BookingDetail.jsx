// BookingDetail.jsx — full details of one booking.
// Admins can change status, assign a technician, and add notes.
// Technicians can move their own job to In progress / Pending / Completed and add notes.

import { useEffect, useState } from 'react'
import { api, formatDate, SERVICE_LABELS, STATUS_LABELS, TECHNICIAN_STATUSES } from './api.js'

function BookingDetail({ id, staff, onClose, onChanged, onSessionExpired }) {
  const isTech = staff.role === 'technician'
  const [booking, setBooking] = useState(null)
  const [technicians, setTechnicians] = useState([])
  const [assigned, setAssigned] = useState('') // selected technician id, as a string
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api(`/bookings/${id}`)
      .then((b) => { setBooking(b); setAssigned(String(b.technician_id ?? '')) })
      .catch((err) => (err.status === 401 ? onSessionExpired() : setError(err.message)))
  }, [id, onSessionExpired])

  // Admins pick from the list of technician accounts
  useEffect(() => {
    if (!isTech) api('/technicians').then(setTechnicians).catch(() => {})
  }, [isTech])

  // Runs a server request, then refreshes this panel and the list
  async function run(path, method, body) {
    setBusy(true)
    setError('')
    try {
      const updated = await api(path, { method, body })
      setBooking(updated)
      setAssigned(String(updated.technician_id ?? ''))
      onChanged()
      return true
    } catch (err) {
      if (err.status === 401) onSessionExpired()
      else setError(err.message)
      return false
    } finally {
      setBusy(false)
    }
  }

  function changeStatus(status) {
    if (status === 'completed' && !confirm('Mark this service as completed?')) return
    if (status === 'cancelled' && !confirm('Cancel this booking?')) return
    run(`/bookings/${id}`, 'PATCH', { status })
  }

  async function addNote(e) {
    e.preventDefault()
    if (await run(`/bookings/${id}/notes`, 'POST', { note })) setNote('')
  }

  if (!booking) {
    return <aside className="admin-detail">{error || 'Loading…'}</aside>
  }

  const isClosed = booking.status === 'completed' || booking.status === 'cancelled'
  // Technicians only get their 3 statuses, and can't change a finished job
  const statusOptions = Object.entries(STATUS_LABELS).filter(([value]) =>
    isTech ? TECHNICIAN_STATUSES.includes(value) : true)
  const statusLocked = isTech && isClosed

  return (
    <aside className="admin-detail">
      <div className="detail-head">
        <div>
          <h2 className="mono">{booking.code}</h2>
          <span className={`status status-${booking.status}`}>{STATUS_LABELS[booking.status]}</span>
        </div>
        <button className="admin-link" onClick={onClose} aria-label="Close">✕</button>
      </div>

      <dl className="detail-list">
        <dt>Customer</dt><dd>{booking.name}</dd>
        <dt>Phone</dt>
        <dd>
          <a href={`tel:${booking.phone}`}>{booking.phone}</a>
          {' · '}
          <a href={`https://wa.me/91${booking.phone}`} target="_blank" rel="noreferrer">WhatsApp</a>
        </dd>
        <dt>Area</dt><dd>{booking.area}</dd>
        <dt>Address</dt><dd>{booking.address || '—'}</dd>
        <dt>Service</dt><dd>{SERVICE_LABELS[booking.service] || booking.service}</dd>
        <dt>Preferred date</dt><dd>{booking.preferred_date || '—'}</dd>
        <dt>Message</dt><dd className="pre">{booking.message || '—'}</dd>
        <dt>Booked on</dt><dd>{formatDate(booking.created_at)}</dd>
        <dt>Last update</dt><dd>{formatDate(booking.updated_at)}</dd>
        {!isTech && <><dt>Technician</dt><dd>{booking.assigned_to || '—'}</dd></>}
        {booking.closed_at && <><dt>Finished on</dt><dd>{formatDate(booking.closed_at)}</dd></>}
      </dl>

      <h3>Status</h3>
      <div className="status-buttons">
        {statusOptions.map(([value, label]) => (
          <button
            key={value}
            className={booking.status === value ? 'active' : ''}
            disabled={busy || statusLocked || booking.status === value}
            onClick={() => changeStatus(value)}
          >
            {label}
          </button>
        ))}
      </div>

      {!isTech && (
        <>
          <h3>Assigned technician</h3>
          <form
            className="inline-form"
            onSubmit={(e) => {
              e.preventDefault()
              run(`/bookings/${id}`, 'PATCH', { technician_id: assigned ? Number(assigned) : null })
            }}
          >
            <select value={assigned} onChange={(e) => setAssigned(e.target.value)}>
              <option value="">— Not assigned —</option>
              {technicians.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            <button
              className="btn btn-primary"
              disabled={busy || assigned === String(booking.technician_id ?? '')}
            >
              Assign
            </button>
          </form>
          {technicians.length === 0 && (
            <p className="admin-empty">No technician accounts yet. Create one with npm run create-staff.</p>
          )}
        </>
      )}

      <h3>Notes & history</h3>
      {!isClosed && (
        <form className="note-form" onSubmit={addNote}>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Called customer, visit fixed for Saturday 10am"
          />
          <button className="btn btn-primary" disabled={busy || !note.trim()}>Add note</button>
        </form>
      )}
      <ul className="notes">
        {booking.notes.map((n) => (
          <li key={n.id}>
            <div className="note-meta">{n.author} · {formatDate(n.created_at)}</div>
            <div className="pre">{n.note}</div>
          </li>
        ))}
        {booking.notes.length === 0 && <li className="admin-empty">No notes yet.</li>}
      </ul>

      {error && <p className="admin-error">{error}</p>}
    </aside>
  )
}

export default BookingDetail
