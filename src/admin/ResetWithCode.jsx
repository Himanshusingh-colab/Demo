// ResetWithCode.jsx — "enter the 6-digit code from your email + a new password".
// Used on the login page (forgot password) and in the Passwords pop-up (change my password).

import { useEffect, useState } from 'react'
import { api } from './api.js'

export const MIN_LENGTH = 8

function ResetWithCode({ email, onDone, onCancel }) {
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)
  const [wait, setWait] = useState(60) // seconds until "send a new code" is allowed

  useEffect(() => {
    if (wait <= 0) return
    const t = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(t)
  }, [wait])

  async function handleSubmit(e) {
    e.preventDefault()
    setInfo('')
    if (!/^\d{6}$/.test(code.trim())) return setError('Enter the 6-digit code from the email.')
    if (password.length < MIN_LENGTH) return setError(`New password must be at least ${MIN_LENGTH} characters.`)
    if (password !== confirm) return setError('The two new passwords do not match.')
    setBusy(true)
    setError('')
    try {
      await api('/auth/reset', { method: 'POST', body: { email, code: code.trim(), newPassword: password } })
      onDone()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function resend() {
    setError('')
    try {
      const r = await api('/auth/forgot', { method: 'POST', body: { email } })
      setWait(r.resendSeconds || 60)
      setInfo('A new code has been sent. Use the newest one.')
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <form className="pw-form" onSubmit={handleSubmit}>
      <p className="pw-hint">
        If <strong>{email}</strong> has a team account, we've emailed it a 6-digit code.
        It expires in 10 minutes. Check your spam folder too.
      </p>
      <input
        inputMode="numeric"
        autoComplete="one-time-code"
        placeholder="6-digit code"
        maxLength={6}
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
        autoFocus
        required
      />
      <input type="password" placeholder={`New password (min ${MIN_LENGTH} characters)`} autoComplete="new-password"
        value={password} onChange={(e) => setPassword(e.target.value)} required />
      <input type="password" placeholder="Repeat new password" autoComplete="new-password"
        value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
      {error && <p className="admin-error">{error}</p>}
      {info && <p className="pw-ok">{info}</p>}
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Set new password'}</button>
      <div className="pw-links">
        <button type="button" className="admin-link" onClick={resend} disabled={wait > 0}>
          {wait > 0 ? `Send a new code (${wait}s)` : 'Send a new code'}
        </button>
        {onCancel && <button type="button" className="admin-link" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  )
}

export default ResetWithCode
