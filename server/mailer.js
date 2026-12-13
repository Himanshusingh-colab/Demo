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
  })
  : null

export async function sendMail({ to, subject, text }) {
  if (!transport) {
    if (NODE_ENV === 'production') throw new Error('Email is not set up on the server (SMTP settings missing).')
    console.log(`\n📧 [Email not set up — showing it here instead]\nTo: ${to}\nSubject: ${subject}\n\n${text}\n`)
    return
  }
  await transport.sendMail({ from: MAIL_FROM || SMTP_USER, to, subject, text })
}
