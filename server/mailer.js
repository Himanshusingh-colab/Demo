// mailer.js — sends emails (used for password reset codes).
//
// Two ways to send, set in .env on your computer or in the host's environment settings:
//
// 1. Brevo (recommended on hosts that block email ports, e.g. Render's free plan).
//    Sends over normal HTTPS, so it is never blocked. Free: 300 emails a day.
//      BREVO_API_KEY=xkeysib-...
//      MAIL_FROM="Kaushiki Solar Care <yourname@gmail.com>"   (must be a sender verified in Brevo)
//
// 2. Gmail (or any SMTP server). Used when BREVO_API_KEY is not set.
//      SMTP_HOST=smtp.gmail.com
//      SMTP_PORT=587
//      SMTP_USER=yourname@gmail.com
//      SMTP_PASS=your-app-password      (Gmail: a 16-letter "App password", no spaces)
//      MAIL_FROM="Kaushiki Solar Care <yourname@gmail.com>"
//
// If neither is set, during development the email is printed in the server
// terminal instead, so you can still test. In production, sending fails.

import nodemailer from 'nodemailer'

const { BREVO_API_KEY, SMTP_HOST, SMTP_PORT = '587', SMTP_USER, SMTP_PASS, MAIL_FROM, NODE_ENV } = process.env

// "Kaushiki Solar Care <me@gmail.com>" → { name: 'Kaushiki Solar Care', email: 'me@gmail.com' }
function parseFrom(value) {
  const m = String(value || '').match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/)
  if (m) return { name: m[1].trim() || undefined, email: m[2].trim() }
  return { email: String(value || SMTP_USER || '').trim() }
}
const sender = parseFrom(MAIL_FROM || SMTP_USER)

const method = BREVO_API_KEY ? 'brevo' : SMTP_HOST && SMTP_USER && SMTP_PASS ? 'smtp' : null

const transport = method === 'smtp'
  ? nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: Number(SMTP_PORT) === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
    // Fail within 15 seconds instead of hanging for minutes (e.g. when a host blocks email ports)
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 20000,
  })
  : null

// Hide most of an email address in logs: singhhimanshu@gmail.com → si***@gmail.com
export const maskEmail = (email) => String(email).replace(/^(.{0,2})[^@]*/, '$1***')

// Talk to Brevo's API. Throws an Error with Brevo's own message when it refuses.
async function brevo(path, body) {
  const res = await fetch(`https://api.brevo.com/v3${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'api-key': BREVO_API_KEY, accept: 'application/json', ...(body && { 'content-type': 'application/json' }) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(`Brevo ${res.status}: ${data.message || data.code || res.statusText}`)
  return data
}

// Called once at startup: logs whether email sending works. Sends nothing.
export async function checkMail() {
  if (method === 'brevo') {
    if (!sender.email) {
      console.log('❌ Email (Brevo): MAIL_FROM is missing — set it to "Name <address verified in Brevo>".')
      return
    }
    try {
      await brevo('/account')
      console.log(`✅ Email: using Brevo, sending from ${maskEmail(sender.email)} (this address must be a verified sender in Brevo)`)
    } catch (err) {
      console.log(`❌ Email (Brevo): ${err.message}`)
      if (/401|unauthor|key/i.test(err.message)) console.log('   → BREVO_API_KEY is wrong. Create a new API key in Brevo: SMTP & API → API Keys.')
    }
    return
  }
  if (method !== 'smtp') {
    console.log(NODE_ENV === 'production'
      ? '❌ Email: NOT set up — add BREVO_API_KEY (or SMTP_HOST, SMTP_USER and SMTP_PASS). Reset codes cannot be sent.'
      : '📧 Email: not set up — reset codes will be printed in this terminal instead.')
    return
  }
  const passNote = SMTP_PASS.includes(' ') ? ' (warning: SMTP_PASS contains spaces — remove them)' : ''
  try {
    await transport.verify()
    console.log(`✅ Email: signed in to ${SMTP_HOST}:${SMTP_PORT} as ${maskEmail(SMTP_USER)}${passNote}`)
  } catch (err) {
    console.log(`❌ Email: could not sign in to ${SMTP_HOST}:${SMTP_PORT} as ${maskEmail(SMTP_USER)}${passNote} — ${err.code || ''} ${err.message}`)
    if (['ETIMEDOUT', 'ECONNREFUSED', 'ESOCKET', 'ECONNECTION'].includes(err.code)) {
      console.log('   → The server could not reach the mail server. Some hosts (e.g. free plans) block outgoing email ports. Use Brevo instead (BREVO_API_KEY).')
    } else if (err.code === 'EAUTH') {
      console.log('   → Wrong SMTP_USER or SMTP_PASS. For Gmail, SMTP_PASS must be a 16-letter App password with no spaces.')
    }
  }
}

export async function sendMail({ to, subject, text }) {
  if (method === 'brevo') {
    await brevo('/smtp/email', { sender, to: [{ email: to }], subject, textContent: text })
    return
  }
  if (method === 'smtp') {
    await transport.sendMail({ from: MAIL_FROM || SMTP_USER, to, subject, text })
    return
  }
  if (NODE_ENV === 'production') throw new Error('Email is not set up on the server (BREVO_API_KEY or SMTP settings missing).')
  console.log(`\n📧 [Email not set up — showing it here instead]\nTo: ${to}\nSubject: ${subject}\n\n${text}\n`)
}
