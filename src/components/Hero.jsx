// Hero.jsx — the large first section with the Kashi ghats photo behind it.
// No state here, only static JSX. Most components are this simple.
// The background photo is set in Hero.css, not here (see the comment there).

import './Hero.css'

// Small stat boxes. Change the numbers here and the page updates.
// NOTE: these are sample figures. Replace them with your real numbers.
const stats = [
  { value: '25%', label: 'More power after cleaning*' },
  { value: '24 hrs', label: 'Visit anywhere in Varanasi' },
  { value: '₹0', label: 'Inspection charge' },
]

function Hero() {
  return (
    // id="home" is the target for links like <a href="#home">
    <section id="home" className="hero">
      <div className="container hero-content">
        <span className="hero-badge">📍 Serving all of Varanasi (Kashi)</span>

        <h1>
          Kashi ki <span className="highlight">dhoop</span>, poori bijli.
          <br />
          Clean panels, full power.
        </h1>

        <p className="hero-text">
          Dust, smog and bird droppings can cut your solar output by up to 25%.
          Kaushiki Solar Care cleans, checks and repairs rooftop solar systems
          across Varanasi so you get every unit you paid for.
        </p>

        <div className="hero-buttons">
          <a href="#contact" className="btn btn-primary">Book a Cleaning</a>
          <a href="#calculator" className="btn btn-outline">Check Your Power Loss</a>
        </div>

        <div className="hero-stats">
          {stats.map((stat) => (
            <div key={stat.label} className="stat">
              <strong>{stat.value}</strong>
              <span>{stat.label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export default Hero
