// ContactForm.jsx — booking form. Shows:
//   1. One state OBJECT holding several form fields
//   2. One shared handleChange function for all inputs
//   3. Form submission + simple validation
//   4. Sending the data to our backend server with fetch()
//   5. Conditional rendering (thank-you message with booking ID OR the form)

import { useState } from 'react'
import './ContactForm.css'

// Starting values for the form, also used to reset it
const emptyForm = { name: '', phone: '', area: '', address: '', service: '', preferred_date: '', message: '' }

function ContactForm() {
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState('')
  const [bookingCode, setBookingCode] = useState('') // e.g. "KSC-0007" after booking
  const [sending, setSending] = useState(false)

  // ONE function for ALL inputs. It uses the input's "name" attribute
  // to know which field to update.
  function handleChange(e) {
    const { name, value } = e.target // e.g. name = "phone", value = "98765"
    // ...form copies all old fields; [name]: value overwrites just one.
    // You must NEVER change state directly (form.phone = x is wrong).
    // Always give React a NEW object.
    setForm({ ...form, [name]: value })
  }

  // "async" lets us use "await" to wait for the server's reply
  async function handleSubmit(e) {
    // By default the browser RELOADS the page when a form is submitted.
    // preventDefault() stops that so React stays in control.
    e.preventDefault()

    // DEBUG: open the browser console to see exactly what was submitted
    console.log('Booking submitted with:', form)

    // Simple validation. /^\d{10}$/ is a "regular expression": exactly 10 digits.
    if (!/^\d{10}$/.test(form.phone)) {
      setError('Please enter a valid 10-digit mobile number.')
      return // stop here, don't submit
    }

    setError('')
    setSending(true)
    try {
      // Send the booking to our server (server/index.js). It saves it in the
      // database and replies with a booking ID that the team sees in /admin.
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Something went wrong.')
      setBookingCode(data.code)
      setForm(emptyForm)
    } catch (err) {
      setError(err.message === 'Failed to fetch'
        ? 'Could not reach our server. Please call us instead.'
        : err.message)
    } finally {
      setSending(false)
    }
  }

  return (
    <section id="contact" className="section contact-section">
      <div className="container contact-inner">
        <div className="contact-text">
          <h2>Book Your Panel Cleaning</h2>
          <p>
            Leave your details and our team will call you back within a few hours
            to fix a visit time. The first inspection is free.
          </p>
          <ul>
            <li>✅ Trained, insured technicians</li>
            <li>✅ Water-saving, scratch-free cleaning</li>
            <li>✅ Photo report after every visit</li>
          </ul>

          {/* <address> is the semantic HTML tag for contact information */}
          <address className="contact-address">
            <strong>📍 Kaushiki Solar Care</strong>
            <br />
            Varanasi, Uttar Pradesh, India
            <br />
            📞 +91 00000 00000
          </address>
        </div>

        {/* CONDITIONAL RENDERING: if we got a booking ID, show the thank-you box;
            otherwise show the form. */}
        {bookingCode ? (
          <div className="form-card thank-you">
            <h3>🙏 Dhanyavaad!</h3>
            <p>Your booking request has been received. We'll call you shortly to confirm the visit.</p>
            <p className="booking-code">
              Your booking ID: <strong>{bookingCode}</strong>
            </p>
            <p className="booking-code-hint">Please keep this ID for any follow-up.</p>
            <button className="btn btn-primary" onClick={() => setBookingCode('')}>
              Book another
            </button>
          </div>
        ) : (
          // onSubmit fires on button click OR when Enter is pressed in a field
          <form className="form-card" onSubmit={handleSubmit}>
            <input
              name="name"           // must match the key in the form object
              placeholder="Full name"
              value={form.name}     // controlled: value comes from state
              onChange={handleChange}
              required              // built-in HTML validation: can't be empty
            />
            <input
              name="phone"
              type="tel"
              placeholder="Mobile number"
              value={form.phone}
              onChange={handleChange}
              required
            />
            <input
              name="area"
              placeholder="Area / locality in Varanasi (e.g. Sigra)"
              value={form.area}
              onChange={handleChange}
              required
            />
            <input
              name="address"
              placeholder="Full address (house no., street, landmark)"
              value={form.address}
              onChange={handleChange}
            />
            <select name="service" value={form.service} onChange={handleChange} required>
              <option value="">Service needed</option>
              <option value="cleaning">Panel cleaning</option>
              <option value="checkup">Health check-up</option>
              <option value="inverter">Inverter service</option>
              <option value="repair">Repair / replacement</option>
              <option value="amc">Yearly AMC plan</option>
            </select>
            <label className="form-label">
              Preferred visit date (optional)
              <input
                name="preferred_date"
                type="date"
                value={form.preferred_date}
                onChange={handleChange}
              />
            </label>
            <textarea
              name="message"
              placeholder="Anything we should know? (system size, problem, etc.)"
              rows={3}
              value={form.message}
              onChange={handleChange}
            />

            {/* && renders the <p> ONLY if error is non-empty */}
            {error && <p className="form-error">{error}</p>}

            <button type="submit" className="btn btn-primary" disabled={sending}>
              {sending ? 'Sending…' : 'Request a Visit'}
            </button>
          </form>
        )}
      </div>
    </section>
  )
}

export default ContactForm
