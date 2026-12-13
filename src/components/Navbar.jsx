// Navbar.jsx — top menu bar. Shows STATE (useState) with a mobile menu
// that opens and closes.

import { useState } from 'react'
import './Navbar.css'

// Menu items stored as DATA (an array of objects). We loop over it below
// instead of writing <a> five times. To add a new link, add one line here.
const links = [
  { label: 'Home', href: '#home' },
  { label: 'Services', href: '#services' },
  { label: 'Dust Check', href: '#calculator' },
  { label: 'Plans', href: '#plans' },
  { label: 'Reviews', href: '#reviews' },
]

function Navbar() {
  // useState creates a variable that React "watches".
  //   isOpen    -> current value (starts as false = menu closed)
  //   setIsOpen -> function that changes it
  // When setIsOpen runs, React re-runs Navbar() and updates the screen.
  const [isOpen, setIsOpen] = useState(false)

  // DEBUG TIP: uncomment the next line, open the browser console (Cmd+Option+J),
  // and watch it print every time the component re-renders.
  // console.log('Navbar rendered. isOpen =', isOpen)

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <a href="#home" className="logo">
          ☀️ Kaushiki <span>Solar Care</span>
        </a>

        {/* Hamburger button, shown only on small screens (see Navbar.css).
            onClick runs a function on click: !isOpen flips true <-> false. */}
        <button
          className="menu-toggle"
          aria-label="Toggle menu"
          onClick={() => setIsOpen(!isOpen)}
        >
          {/* Ternary operator: condition ? valueIfTrue : valueIfFalse */}
          {isOpen ? '✕' : '☰'}
        </button>

        {/* Template string: when isOpen is true the class becomes "nav-links open".
            The CSS rule .nav-links.open then makes the menu visible on mobile. */}
        <nav className={`nav-links ${isOpen ? 'open' : ''}`}>
          {/* .map() loops over the array and returns one <a> per item.
              React needs a unique "key" on each item in a list to track it. */}
          {links.map((link) => (
            <a key={link.href} href={link.href} onClick={() => setIsOpen(false)}>
              {link.label}
            </a>
          ))}
          <a href="#contact" className="btn btn-primary" onClick={() => setIsOpen(false)}>
            Book Cleaning
          </a>
        </nav>
      </div>
    </header>
  )
}

export default Navbar
