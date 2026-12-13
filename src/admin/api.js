// api.js — small helper for talking to our backend from the admin panel.
// The login cookie is sent automatically by the browser.

export const STATUS_LABELS = {
  new: 'New',
  assigned: 'Assigned',
  in_progress: 'In progress',
  pending: 'Pending',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

// Statuses a technician can set on their own jobs
export const TECHNICIAN_STATUSES = ['in_progress', 'pending', 'completed']

export const SERVICE_LABELS = {
  cleaning: 'Panel cleaning',
  checkup: 'Health check-up',
  inverter: 'Inverter service',
  repair: 'Repair / replacement',
  amc: 'Yearly AMC plan',
}

export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const err = new Error(data.error || 'Something went wrong.')
    err.status = res.status
    throw err
  }
  return data
}

// SQLite stores times in UTC like "2026-11-21 10:30:00" — show them in local time
export function formatDate(sqlTime) {
  if (!sqlTime) return '—'
  return new Date(sqlTime.replace(' ', 'T') + 'Z').toLocaleString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
  })
}
