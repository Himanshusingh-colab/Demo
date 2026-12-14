// EnquiryForm.jsx — the customer's enquiry. It is saved straight into Firebase as a new
// lead, appears in the CRM (/crm) under "New enquiry" within a second, and is emailed to the team.

import { addDoc, collection } from 'firebase/firestore'
import { useState } from 'react'
import { db, firebaseReady } from '../firebase.js'
import { BUSINESS, CUSTOMER_TYPES, DISTRICTS } from './business.js'

const empty = { name: '', phone: '', email: '', district: 'Varanasi', locality: '', address: '', type: 'Residential', bill: '', notes: '', website: '' }

// Today's date as YYYY-MM-DD in the visitor's time zone (the CRM's follow-up date)
function today() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// Emails the team about a new enquiry through Web3Forms (free, no server needed).
// The email goes to the address the Web3Forms access key was created with.
// The enquiry is already saved in the CRM, so an email failure is only logged.
const WEB3FORMS_KEY = import.meta.env.VITE_WEB3FORMS_KEY

async function emailTeam(lead, code) {
  if (!WEB3FORMS_KEY) return
  try {
    const res = await fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        access_key: WEB3FORMS_KEY,
        subject: `New solar enquiry: ${lead.name}, ${lead.city}`,
        from_name: `${BUSINESS.name} website`,
        Name: lead.name,
        Phone: lead.phone,
        ...(lead.email && { email: lead.email }), // lets you press Reply to answer the customer
        District: lead.district,
        Area: lead.city,
        Address: lead.address || '-',
        'Property type': lead.type,
        'Monthly bill': lead.bill ? `₹${lead.bill}` : '-',
        Notes: lead.notes || '-',
        Reference: code,
        'Open the CRM': `${window.location.origin}/crm`,
      }),
    })
    const out = await res.json().catch(() => ({}))
    if (!res.ok || out.success === false) console.warn('Enquiry email not sent:', out.message || res.status)
  } catch (err) {
    console.warn('Enquiry email not sent:', err)
  }
}

function EnquiryForm() {
  const [form, setForm] = useState(empty)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState(null) // { name, ref } after sending

  const set = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    setError('')
    const phone = form.phone.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '')
    if (!/^[6-9]\d{9}$/.test(phone)) return setError('Please enter a 10-digit mobile number.')
    if (form.website) return setDone({ name: form.name, ref: '—' }) // filled by spam bots only
    if (!firebaseReady) return setError('The enquiry form is not connected yet. Please call us instead.')

    const locality = form.locality.trim()
    const lead = {
      name: form.name.trim(),
      phone,
      district: form.district,
      city: locality ? `${locality}, ${form.district}` : form.district,
      type: form.type,
      source: 'Website',
      stage: 'enquiry',
      priority: 'Warm',
      createdAt: Date.now(),
      followUp: today(),
      payments: [],
      activity: [{ t: Date.now(), k: 'Created', x: 'Enquiry received via Website' }],
    }
    if (form.email.trim()) lead.email = form.email.trim()
    if (form.address.trim()) lead.address = form.address.trim()
    if (form.notes.trim()) lead.notes = form.notes.trim()
    if (Number(form.bill) > 0) lead.bill = Math.round(Number(form.bill))

    setSending(true)
    try {
      const ref = await addDoc(collection(db, 'leads'), lead)
      const code = ref.id.slice(0, 6).toUpperCase()
      await emailTeam(lead, code)
      setDone({ name: lead.name, ref: code })
      setForm(empty)
    } catch (err) {
      console.error(err)
      setError(`Sorry, we couldn't send your enquiry. Please call ${BUSINESS.phone}.`)
    } finally {
      setSending(false)
    }
  }

  if (done) {
    return (
      <div className="enq-card enq-done" role="status">
        <h3>Thank you, {done.name.split(' ')[0]}!</h3>
        <p>Your enquiry has reached our team. We will call you within one working day to fix a free site survey.</p>
        <p className="enq-ref">Reference: <strong>{done.ref}</strong></p>
        <button className="btn btn-line" onClick={() => setDone(null)}>Send another enquiry</button>
      </div>
    )
  }

  return (
    <form className="enq-card" onSubmit={submit} noValidate={false}>
      <div className="enq-grid">
        <label className="wide">
          <span>Your name *</span>
          <input name="name" value={form.name} onChange={set} required maxLength={100} autoComplete="name" />
        </label>
        <label>
          <span>Mobile number *</span>
          <input name="phone" type="tel" inputMode="numeric" value={form.phone} onChange={set} required maxLength={14} autoComplete="tel" placeholder="10-digit mobile" />
        </label>
        <label>
          <span>Email</span>
          <input name="email" type="email" value={form.email} onChange={set} maxLength={120} autoComplete="email" />
        </label>
        <label>
          <span>District *</span>
          <select name="district" value={form.district} onChange={set}>
            {Object.keys(DISTRICTS).map((d) => <option key={d}>{d}</option>)}
          </select>
        </label>
        <label>
          <span>Area / locality *</span>
          <input name="locality" list="localities" value={form.locality} onChange={set} required maxLength={80} placeholder={`e.g. ${DISTRICTS[form.district][0]}`} />
          <datalist id="localities">
            {DISTRICTS[form.district].map((l) => <option key={l} value={l} />)}
          </datalist>
        </label>
        <label className="wide">
          <span>Full address</span>
          <input name="address" value={form.address} onChange={set} maxLength={300} autoComplete="street-address" placeholder="House no., street, landmark" />
        </label>
        <label>
          <span>Property type</span>
          <select name="type" value={form.type} onChange={set}>
            {CUSTOMER_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
        <label>
          <span>Monthly electricity bill (₹)</span>
          <input name="bill" type="number" inputMode="numeric" min="0" max="10000000" value={form.bill} onChange={set} placeholder="e.g. 2500" />
        </label>
        <label className="wide">
          <span>Anything else we should know?</span>
          <textarea name="notes" rows={3} value={form.notes} onChange={set} maxLength={1000} placeholder="Roof type, load, when you want it installed…" />
        </label>
        {/* Hidden from people; bots fill it in and get ignored */}
        <label className="hp" aria-hidden="true">
          <span>Website</span>
          <input name="website" tabIndex={-1} autoComplete="off" value={form.website} onChange={set} />
        </label>
      </div>
      {error && <p className="enq-error" role="alert">{error}</p>}
      <button className="btn btn-sun" disabled={sending}>{sending ? 'Sending…' : 'Request a free site survey'}</button>
      <p className="enq-small">We only use your details to contact you about solar. No spam.</p>
    </form>
  )
}

export default EnquiryForm
