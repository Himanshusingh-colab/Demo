// AdminApp.jsx — the team's booking panel (opened at /admin).
// Shows the Login screen until someone logs in, then the Dashboard.

import { useCallback, useEffect, useState } from 'react'
import { api } from './api.js'
import Login from './Login.jsx'
import Dashboard from './Dashboard.jsx'
import './Admin.css'

function AdminApp() {
  const [staff, setStaff] = useState(null)   // logged-in team member, or null
  const [checking, setChecking] = useState(true)

  // On first load, ask the server "am I already logged in?"
  useEffect(() => {
    document.title = 'Team panel · Kaushiki Solar Care'
    api('/auth/me')
      .then(setStaff)
      .catch(() => setStaff(null))
      .finally(() => setChecking(false))
  }, [])

  // useCallback keeps the same function between renders, so child effects don't re-run
  const sessionExpired = useCallback(() => setStaff(null), [])

  async function logout() {
    await api('/auth/logout', { method: 'POST' }).catch(() => {})
    setStaff(null)
  }

  if (checking) return <div className="admin-loading">Loading…</div>
  if (!staff) return <Login onLogin={setStaff} />
  return <Dashboard staff={staff} onLogout={logout} onSessionExpired={sessionExpired} />
}

export default AdminApp
