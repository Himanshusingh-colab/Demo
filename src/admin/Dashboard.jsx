// Dashboard.jsx — list of bookings with filters and search.
// Click a booking to open its details on the right.

import { useCallback, useEffect, useState } from 'react'
import { api, formatDate, SERVICE_LABELS, STATUS_LABELS } from './api.js'
import BookingDetail from './BookingDetail.jsx'
import PasswordPanel from './PasswordPanel.jsx'

const OPEN_STATUSES = ['new', 'assigned', 'in_progress', 'pending']

const FILTERS = [
  { value: 'open', label: 'Open' },
  ...Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label })),
  { value: 'all', label: 'All' },
]

function Dashboard({ staff, onLogout, onSessionExpired }) {
  const [filter, setFilter] = useState('open')
  const [search, setSearch] = useState('')
  const [bookings, setBookings] = useState([])
  const [counts, setCounts] = useState({})
  const [selectedId, setSelectedId] = useState(null)
  const [error, setError] = useState('')
  const [showPasswords, setShowPasswords] = useState(false)
  const isTech = staff.role === 'technician'
  // Technicians never have 'new' jobs (a job becomes 'assigned' when it reaches them)
  const filters = isTech ? FILTERS.filter((f) => f.value !== 'new') : FILTERS

  const load = useCallback(async () => {
    try {
      const data = await api(`/bookings?status=${filter}&q=${encodeURIComponent(search)}`)
      setBookings(data.bookings)
      setCounts(data.counts)
      setError('')
    } catch (err) {
      if (err.status === 401) onSessionExpired()
      else setError(err.message)
    }
  }, [filter, search, onSessionExpired])

  // Reload when the filter/search changes, and every 30 seconds for new bookings
  useEffect(() => {
    const t = setTimeout(load, 250) // small delay so we don't search on every keystroke
    const interval = setInterval(load, 30000)
    return () => { clearTimeout(t); clearInterval(interval) }
  }, [load])

  const openCount = OPEN_STATUSES.reduce((sum, s) => sum + (counts[s] || 0), 0)

  return (
    <div className="admin">
      <header className="admin-header">
        <div className="admin-logo">☀️ Kaushiki <span>Solar Care</span> · {isTech ? 'My jobs' : 'Bookings'}</div>
        <div className="admin-user">
          {staff.name}
          <button className="admin-link" onClick={() => setShowPasswords(true)}>
            {isTech ? 'Change password' : 'Passwords'}
          </button>
          <button className="admin-link" onClick={onLogout}>Log out</button>
        </div>
      </header>

      <div className="admin-stats">
        <Stat label="Open" value={openCount} />
        {isTech
          ? <Stat label="Assigned" value={counts.assigned || 0} highlight />
          : <Stat label="New (unassigned)" value={counts.new || 0} highlight />}
        <Stat label="In progress" value={counts.in_progress || 0} />
        <Stat label="Pending" value={counts.pending || 0} />
        <Stat label="Completed" value={counts.completed || 0} />
      </div>

      <div className="admin-toolbar">
        <div className="admin-filters">
          {filters.map((f) => (
            <button
              key={f.value}
              className={filter === f.value ? 'active' : ''}
              onClick={() => setFilter(f.value)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <input
          className="admin-search"
          placeholder="Search name, phone, booking ID, area…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {error && <p className="admin-error">{error}</p>}

      <div className={`admin-body ${selectedId ? 'with-detail' : ''}`}>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Booking ID</th>
                <th>Customer</th>
                <th>Phone</th>
                <th>Area</th>
                <th>Service</th>
                <th>Booked on</th>
                {!isTech && <th>Technician</th>}
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {bookings.map((b) => (
                <tr
                  key={b.id}
                  className={selectedId === b.id ? 'selected' : ''}
                  onClick={() => setSelectedId(b.id)}
                >
                  <td className="mono">{b.code}</td>
                  <td>{b.name}</td>
                  <td>{b.phone}</td>
                  <td>{b.area}</td>
                  <td>{SERVICE_LABELS[b.service] || b.service}</td>
                  <td>{formatDate(b.created_at)}</td>
                  {!isTech && <td>{b.assigned_to || '—'}</td>}
                  <td><span className={`status status-${b.status}`}>{STATUS_LABELS[b.status]}</span></td>
                </tr>
              ))}
              {bookings.length === 0 && (
                <tr><td colSpan={isTech ? 7 : 8} className="admin-empty">
                  {isTech ? 'No jobs here.' : 'No bookings here.'}
                </td></tr>
              )}
            </tbody>
          </table>
        </div>

        {selectedId && (
          <BookingDetail
            key={selectedId}
            id={selectedId}
            staff={staff}
            onClose={() => setSelectedId(null)}
            onChanged={load}
            onSessionExpired={onSessionExpired}
          />
        )}
      </div>

      {showPasswords && (
        <PasswordPanel
          staff={staff}
          onClose={() => setShowPasswords(false)}
          onSessionExpired={onSessionExpired}
        />
      )}
    </div>
  )
}

function Stat({ label, value, highlight }) {
  return (
    <div className={`admin-stat ${highlight && value > 0 ? 'highlight' : ''}`}>
      <span>{value}</span>
      {label}
    </div>
  )
}

export default Dashboard
