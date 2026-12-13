// create-staff.js — add a team member (or reset their password).
// Team members log in with their email address.
//
// Usage:
//   npm run create-staff -- <email> "<Full Name>" <password> [admin|technician]
// Examples:
//   npm run create-staff -- ravi@example.com "Ravi Kumar" MyStrongPass123              (admin, the default)
//   npm run create-staff -- pooja@example.com "Pooja" MyStrongPass123 technician       (technician)
//
// To change the email of an existing account, use:  npm run set-email

import { db } from './db.js'
import { hashPassword, isEmail, MIN_PASSWORD_LENGTH } from './auth.js'

const [rawEmail, name, password, role = 'admin'] = process.argv.slice(2)
const email = String(rawEmail ?? '').trim().toLowerCase()

if (!email || !name || !password) {
  console.log('Usage: npm run create-staff -- <email> "<Full Name>" <password> [admin|technician]')
  process.exit(1)
}
if (!isEmail(email)) {
  console.log(`"${rawEmail}" is not a valid email address.`)
  process.exit(1)
}
if (!['admin', 'technician'].includes(role)) {
  console.log('Role must be "admin" or "technician".')
  process.exit(1)
}
if (password.length < MIN_PASSWORD_LENGTH) {
  console.log(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`)
  process.exit(1)
}

db.prepare(`
  INSERT INTO staff (email, name, password_hash, role) VALUES (?, ?, ?, ?)
  ON CONFLICT(email) DO UPDATE SET name = excluded.name, password_hash = excluded.password_hash, role = excluded.role`)
  .run(email, name, hashPassword(password), role)

console.log(`✅ ${role} account ready: ${email} (${name})`)
