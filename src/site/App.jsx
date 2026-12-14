// App.jsx — the customer website, top to bottom.

import EnquiryForm from './EnquiryForm.jsx'
import HeroSlider from './HeroSlider.jsx'
import { BUSINESS, DISTRICTS, SLIDES } from './business.js'

const YEAR = new Date().getFullYear()

const SERVICES = [
  ['Home rooftop solar', 'On-grid systems from 1 kW for houses and terraces, sized from your electricity bill.'],
  ['Shops, schools and offices', 'Commercial and institutional systems that cut daytime power costs.'],
  ['Subsidy and net metering', 'We file the PM Surya Ghar subsidy and the DISCOM net-meter application for you.'],
  ['Cleaning and maintenance', 'Panel cleaning, health check-ups and yearly AMC plans to keep generation high.'],
]

const STEPS = [
  ['Enquiry', 'Send the form or call us.'],
  ['Free site survey', 'We check your roof, shade and load.'],
  ['Quotation', 'Price, subsidy and payback, in writing.'],
  ['Installation', 'Panels, inverter and earthing, by our own team.'],
  ['Net metering', 'Application and inspection with the DISCOM.'],
  ['Subsidy credited', 'Central subsidy paid into your bank account.'],
]

function Header() {
  return (
    <header className="site-head">
      <a className="logo" href="#top">
        <svg width="30" height="30" viewBox="0 0 40 40" aria-hidden="true">
          <circle cx="20" cy="20" r="8" fill="currentColor" />
          <g stroke="currentColor" strokeWidth="3" strokeLinecap="round">
            <path d="M20 3v5M20 32v5M3 20h5M32 20h5M8 8l3.5 3.5M28.5 28.5L32 32M8 32l3.5-3.5M28.5 11.5L32 8" />
          </g>
        </svg>
        {BUSINESS.name}
      </a>
      <nav className="site-nav" aria-label="Sections">
        <a href="#services">Services</a>
        <a href="#how">How it works</a>
        <a href="#areas">Areas</a>
        <a className="btn btn-sun btn-sm" href="#enquire">Enquire</a>
      </nav>
    </header>
  )
}

function App() {
  return (
    <>
      <Header />
      <main id="top">
        <HeroSlider />

        <section className="band subsidy">
          <div className="wrap subsidy-in">
            <div>
              <h2>Up to ₹78,000 central subsidy for homes</h2>
              <p>
                Under PM Surya Ghar Muft Bijli Yojana, homes get ₹30,000 per kW for the first 2 kW and
                ₹18,000 for the 3rd kW. We check your eligibility and do the paperwork.
              </p>
            </div>
            <a className="btn btn-line" href="https://pmsuryaghar.gov.in" target="_blank" rel="noreferrer">
              Official scheme site
            </a>
          </div>
          <p className="wrap small muted">Subsidy rates as published by the scheme; they can change. Check the official site for the current rates.</p>
        </section>

        <section className="band" id="services">
          <div className="wrap">
            <h2>What we do</h2>
            <div className="cards">
              {SERVICES.map(([t, d]) => (
                <article key={t} className="card">
                  <h3>{t}</h3>
                  <p>{d}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="band alt" id="how">
          <div className="wrap">
            <h2>From enquiry to subsidy</h2>
            <ol className="steps">
              {STEPS.map(([t, d]) => (
                <li key={t}>
                  <b>{t}</b>
                  <span>{d}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="band" id="areas">
          <div className="wrap">
            <h2>Serving Varanasi and Ghazipur</h2>
            <p className="muted">Our survey and installation teams cover both districts of Uttar Pradesh.</p>
            <div className="areas">
              {Object.entries(DISTRICTS).map(([d, places]) => (
                <article key={d} className="area">
                  <h3>{d}</h3>
                  <p>{places.join(' · ')}</p>
                  <p className="small muted">and nearby areas</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="band enquire" id="enquire">
          <div className="wrap enquire-in">
            <div className="enquire-text">
              <h2>Book a free site survey</h2>
              <p>Tell us a little about your home or business. We will call you back to fix a time for the survey.</p>
              <ul>
                <li>No charge and no obligation for the survey</li>
                <li>Quotation shows the subsidy and payback in years</li>
                <li>Local team for Varanasi and Ghazipur</li>
              </ul>
              <p>
                Prefer to talk? Call <a href={`tel:${BUSINESS.phone.replace(/\s/g, '')}`}>{BUSINESS.phone}</a> or{' '}
                <a href={`https://wa.me/${BUSINESS.whatsapp}`} target="_blank" rel="noreferrer">WhatsApp us</a>.
              </p>
            </div>
            <EnquiryForm />
          </div>
        </section>
      </main>

      <footer className="site-foot">
        <div className="wrap foot-in">
          <div>
            <b>{BUSINESS.name}</b>
            <p>Rooftop solar installation · Varanasi &amp; Ghazipur, Uttar Pradesh</p>
            <p>{BUSINESS.phone} · {BUSINESS.email}</p>
          </div>
          <div className="credits">
            <p>Photos from Wikimedia Commons:</p>
            <p>
              {SLIDES.map((s, i) => (
                <span key={s.src}>
                  {i > 0 && ' · '}
                  <a href={s.source} target="_blank" rel="noreferrer">{s.caption}</a> ({s.credit})
                </span>
              ))}
            </p>
          </div>
        </div>
        <p className="wrap small">© {YEAR} {BUSINESS.name}</p>
      </footer>
    </>
  )
}

export default App
