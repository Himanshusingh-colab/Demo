// set-email.js — change the email a team member logs in with.
// Also used once to move old username accounts (e.g. "admin") over to email login.
//
// Usage:
//   npm run set-email                                  (lists everyone and their current login)
//   npm run set-email -- <current login> <new email>
// Example:
//   npm run set-email -- pooja pooja@example.com

import { db } from './db.js'
import { isEmail } from './auth.js'

const [current, rawEmail] = process.argv.slice(2)
const staffList = () => db.prepare('SELECT email AS login, name, role FROM staff ORDER BY role, name').all()

if (!current || !rawEmail) {
  console.log('Usage: npm run set-email -- <current login> <new email>\n\nTeam members:')
  console.table(staffList())
  process.exit(current ? 1 : 0)
}

const email = rawEmail.trim().toLowerCase()
if (!isEmail(email)) {
  console.log(`"${rawEmail}" is not a valid email address.`)
  process.exit(1)
}

const member = db.prepare('SELECT id, name FROM staff WHERE email = ?').get(current.trim().toLowerCase())
if (!member) {
  console.log(`No team member logs in as "${current}". Team members:`)
  console.table(staffList())
  process.exit(1)
}
if (db.prepare('SELECT 1 FROM staff WHERE email = ? AND id != ?').get(email, member.id)) {
  console.log(`${email} is already used by another team member.`)
  process.exit(1)
}

db.prepare('UPDATE staff SET email = ? WHERE id = ?').run(email, member.id)
console.log(`✅ ${member.name} now logs in with ${email}`)
