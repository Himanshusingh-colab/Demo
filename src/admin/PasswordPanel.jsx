// PasswordPanel.jsx — pop-up for passwords. Every reset uses a 6-digit code sent by email.
//   Everyone:    change their own password (code goes to their own email).
//   Admins also: send a reset code to any team member (e.g. when someone forgot it).

import { useEffect, useState } from 'react'
import { api } from './api.js'
import ResetWithCode from './ResetWithCode.jsx'

function PasswordPanel({ staff, onClose, onSessionExpired }) {
  const isAdmin = staff.role === 'admin'
  const [team, setTeam] = useState([])
  const [teamError, setTeamError] = useState('')

  useEffect(() => {
    if (!isAdmin) return
    api('/staff')
      .then(setTeam)
      .catch((err) => (err.status === 401 ? onSessionExpired() : setTeamError(err.message)))
  }, [isAdmin, onSessionExpired])

  // Close with the Escape key
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const others = team.filter((m) => m.id !== staff.id)

  return (
    <div className="admin-modal-backdrop" onClick={onClose}>
      <div className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="pw-title" onClick={(e) => e.stopPropagation()}>
        <div className="detail-head">
          <h2 id="pw-title">Passwords</h2>
          <button className="admin-link" onClick={onClose}>Close</button>
        </div>

        <h3>Change my password</h3>
        <ChangeOwnPassword email={staff.email} />

        {isAdmin && (
          <>
            <h3>Reset a team member's password</h3>
            <p className="pw-hint">
              We'll email them a 6-digit code. They open the team login page, choose
              <strong> Forgot password? → I already have a code</strong>, and set a new password.
            </p>
            {teamError && <p className="admin-error">{teamError}</p>}
            <ul className="pw-team">
              {others.map((m) => (
                <SendMemberCode key={m.id} member={m} onSessionExpired={onSessionExpired} />
              ))}
              {team.length > 0 && others.length === 0 && <li className="pw-hint">No other team members yet.</li>}
            </ul>
          </>
        )}
      </div>
    </div>
  )
}

function ChangeOwnPassword({ email }) {
  const [step, setStep] = useState('start') // 'start' | 'code' | 'done'
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function sendCode() {
    setBusy(true)
    setError('')
    try {
      await api('/auth/forgot', { method: 'POST', body: { email } })
      setStep('code')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (step === 'code') {
    return <ResetWithCode email={email} onDone={() => setStep('done')} onCancel={() => setStep('start')} />
  }
  return (
    <div className="pw-form">
      {step === 'done'
        ? <p className="pw-ok">✅ Password changed. Other devices have been logged out.</p>
        : <p className="pw-hint">We'll send a 6-digit code to <strong>{email}</strong> to confirm it's you.</p>}
      {error && <p className="admin-error">{error}</p>}
      {step === 'start' && (
        <button className="btn btn-primary" onClick={sendCode} disabled={busy}>
          {busy ? 'Sending…' : 'Email me a code'}
        </button>
      )}
    </div>
  )
}

function SendMemberCode({ member, onSessionExpired }) {
  const [msg, setMsg] = useState({ error: '', ok: '' })
  const [busy, setBusy] = useState(false)

  async function send() {
    setBusy(true)
    setMsg({ error: '', ok: '' })
    try {
      await api(`/staff/${member.id}/send-reset`, { method: 'POST' })
      setMsg({ error: '', ok: `✅ Code sent to ${member.email}.` })
    } catch (err) {
      if (err.status === 401) return onSessionExpired()
      setMsg({ error: err.message, ok: '' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <li>
      <div className="pw-member">
        <span>
          <strong>{member.name}</strong> <span className="note-meta">{member.email} · {member.role}</span>
        </span>
        <button className="btn btn-outline" onClick={send} disabled={busy}>
          {busy ? 'Sending…' : 'Send reset code'}
        </button>
      </div>
      {msg.error && <p className="admin-error">{msg.error}</p>}
      {msg.ok && <p className="pw-ok">{msg.ok}</p>}
    </li>
  )
}

export default PasswordPanel
