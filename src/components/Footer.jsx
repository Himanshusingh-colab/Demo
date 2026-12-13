// Footer.jsx — bottom of the page. Note the {} for JavaScript inside JSX.

import './Footer.css'

// Computed ONCE when the file loads, OUTSIDE the component.
// Components should be "pure": same input gives the same output on every render.
// new Date() is different every time, so we keep it out of the render
// (the linter warned about this, which is a good example of linting as debugging).
const year = new Date().getFullYear() // e.g. 2026

function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <div>
          <p className="logo">☀️ Kaushiki <span>Solar Care</span></p>
          <p>Solar panel cleaning &amp; maintenance</p>
        </div>
        <div>
          {/* Replace with your full shop address and real phone/email */}
          <p>📍 Varanasi, Uttar Pradesh, India</p>
          <p>📞 +91 00000 00000 · ✉️ hello@example.com</p>
        </div>
      </div>

      <div className="container footer-bottom">
        {/* Curly braces {} = "run JavaScript here and show the result" */}
        <p>© {year} Kaushiki Solar Care. All rights reserved.</p>
        {/* The Kashi photo is free to use ONLY if we credit the photographer.
            Its licence (CC BY 4.0) requires this line, so keep it. */}
        <p className="photo-credit">
          Kashi ghats photo:{' '}
          <a
            href="https://commons.wikimedia.org/wiki/File:Varanasi,_India,_Ganges_River,_ghats,_temples_and_embankments.jpg"
            target="_blank"       // opens in a new tab
            rel="noreferrer"      // security best practice for target="_blank"
          >
            Vyacheslav Argenberg
          </a>
          ,{' '}
          <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
            CC BY 4.0
          </a>
        </p>
      </div>
    </footer>
  )
}

export default Footer
