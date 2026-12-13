// Login.jsx — team login form (email + password),
// plus "Forgot password?": we email a 6-digit code, then they choose a new password.

import { useState } from 'react'
import { api } from './api.js'
import ResetWithCode from './ResetWithCode.jsx'

function Login({ onLogin }) {
  const [mode, setMode] = useState('login') // 'login' | 'forgot' | 'code'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  function goTo(next) {
    setMode(next)
    setError('')
    setNotice('')
  }

  async function handleLogin(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      onLogin(await api('/auth/login', { method: 'POST', body: { email, password } }))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function sendCode(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api('/auth/forgot', { method: 'POST', body: { email } })
      goTo('code')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const emailInput = (
    <input
      type="email"
      placeholder="Email"
      autoComplete="username"
      value={email}
      onChange={(e) => setEmail(e.target.value)}
      required
    />
  )

  return (
    <div className="admin-login-page">
      <div className="admin-login-card">
        <h1>☀️ Kaushiki <span>Solar Care</span></h1>

        {mode === 'login' && (
          <form className="admin-login-form" onSubmit={handleLogin}>
            <p>Team login</p>
            {emailInput}
            <input
              type="password"
              placeholder="Password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            {notice && <p className="pw-ok">{notice}</p>}
            {error && <p className="admin-error">{error}</p>}
            <button className="btn btn-primary" disabled={busy}>
              {busy ? 'Logging in…' : 'Log in'}
            </button>
            <button type="button" className="admin-link" onClick={() => goTo('forgot')}>Forgot password?</button>
          </form>
        )}

        {mode === 'forgot' && (
          <form className="admin-login-form" onSubmit={sendCode}>
            <p>Reset your password</p>
            <p className="pw-hint">Enter your team email. We'll send you a 6-digit code.</p>
            {emailInput}
            {error && <p className="admin-error">{error}</p>}
            <button className="btn btn-primary" disabled={busy}>{busy ? 'Sending…' : 'Email me a code'}</button>
            <button type="button" className="admin-link" onClick={() => email ? goTo('code') : setError('Enter your email first.')}>
              I already have a code
            </button>
            <button type="button" className="admin-link" onClick={() => goTo('login')}>Back to login</button>
          </form>
        )}

        {mode === 'code' && (
          <>
            <p>Reset your password</p>
            <ResetWithCode
              email={email}
              onDone={() => { goTo('login'); setPassword(''); setNotice('✅ Password changed. Log in with your new password.') }}
              onCancel={() => goTo('login')}
            />
          </>
        )}
      </div>
    </div>
  )
}

export default Login
