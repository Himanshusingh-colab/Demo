// create-staff.js — add a team member (or reset their password).
//
// Usage:
//   npm run create-staff -- <username> "<Full Name>" <password> [admin|technician]
// Examples:
//   npm run create-staff -- ravi "Ravi Kumar" MyStrongPass123              (admin, the default)
//   npm run create-staff -- pooja "Pooja" MyStrongPass123 technician       (technician)

import { db } from './db.js'
import { hashPassword } from './auth.js'

const [username, name, password, role = 'admin'] = process.argv.slice(2)

if (!username || !name || !password) {
  console.log('Usage: npm run create-staff -- <username> "<Full Name>" <password> [admin|technician]')
  process.exit(1)
}
if (!['admin', 'technician'].includes(role)) {
  console.log('Role must be "admin" or "technician".')
  process.exit(1)
}
if (password.length < 8) {
  console.log('Password must be at least 8 characters.')
  process.exit(1)
}

db.prepare(`
  INSERT INTO staff (username, name, password_hash, role) VALUES (?, ?, ?, ?)
  ON CONFLICT(username) DO UPDATE SET name = excluded.name, password_hash = excluded.password_hash, role = excluded.role`)
  .run(username.toLowerCase(), name, hashPassword(password), role)

console.log(`✅ ${role} account ready: ${username.toLowerCase()} (${name})`)
