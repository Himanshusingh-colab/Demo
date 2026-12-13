// mailer.js — sends emails (used for password reset codes).
//
// Set these in a .env file in the project folder (never commit it):
//   SMTP_HOST=smtp.gmail.com
//   SMTP_PORT=587
//   SMTP_USER=yourname@gmail.com
//   SMTP_PASS=your-app-password        (Gmail: an "App password", not your normal password)
//   MAIL_FROM="Kaushiki Solar Care <yourname@gmail.com>"
//
// If these aren't set, during development the email is printed in the server
// terminal instead, so you can still test. In production, sending fails.

import nodemailer from 'nodemailer'

const { SMTP_HOST, SMTP_PORT = '587', SMTP_USER, SMTP_PASS, MAIL_FROM, NODE_ENV } = process.env

const transport = SMTP_HOST && SMTP_USER && SMTP_PASS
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

// Called once at startup: logs whether email sending works. Sends nothing.
export async function checkMail() {
  if (!transport) {
    console.log(NODE_ENV === 'production'
      ? '❌ Email: NOT set up — SMTP_HOST, SMTP_USER and SMTP_PASS are missing. Reset codes cannot be sent.'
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
      console.log('   → The server could not reach the mail server. Some hosts (e.g. free plans) block outgoing email ports.')
    } else if (err.code === 'EAUTH') {
      console.log('   → Wrong SMTP_USER or SMTP_PASS. For Gmail, SMTP_PASS must be a 16-letter App password with no spaces.')
    }
  }
}

export async function sendMail({ to, subject, text }) {
  if (!transport) {
    if (NODE_ENV === 'production') throw new Error('Email is not set up on the server (SMTP settings missing).')
    console.log(`\n📧 [Email not set up — showing it here instead]\nTo: ${to}\nSubject: ${subject}\n\n${text}\n`)
    return
  }
  await transport.sendMail({ from: MAIL_FROM || SMTP_USER, to, subject, text })
}
