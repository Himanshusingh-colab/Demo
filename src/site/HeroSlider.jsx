// HeroSlider.jsx — full-width moving wallpaper at the top of the home page.
// A new photo fades in every 3 seconds, each one slowly zooming while it shows.

import { useEffect, useState } from 'react'
import { BUSINESS, SLIDES } from './business.js'

const SECONDS_PER_SLIDE = 3

function HeroSlider() {
  const [current, setCurrent] = useState(0)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    if (paused) return
    const t = setTimeout(() => setCurrent((c) => (c + 1) % SLIDES.length), SECONDS_PER_SLIDE * 1000)
    return () => clearTimeout(t)
  }, [current, paused])

  return (
    <section className="hero" aria-label="Kaushiki Solar" aria-roledescription="carousel">
      <div className="slides">
        {SLIDES.map((s, i) => (
          <img
            key={s.src}
            src={s.src}
            alt={s.alt}
            className={i === current ? 'slide on' : 'slide'}
            aria-hidden={i !== current}
            fetchPriority={i === 0 ? 'high' : 'low'}
            loading={i === 0 ? 'eager' : 'lazy'}
          />
        ))}
      </div>
      <div className="hero-shade" />

      <div className="hero-text">
        <p className="hero-kicker">Rooftop solar · Varanasi &amp; Ghazipur</p>
        <h1>Cut your electricity bill with solar on your own roof</h1>
        <p className="hero-sub">
          Free site survey, honest quotation, installation, net metering and the PM Surya Ghar
          subsidy paperwork — one local team from start to finish.
        </p>
        <div className="hero-cta">
          <a className="btn btn-sun" href="#enquire">Book a free site survey</a>
          <a className="btn btn-ghost" href={`tel:${BUSINESS.phone.replace(/\s/g, '')}`}>Call {BUSINESS.phone}</a>
        </div>
      </div>

      <div className="hero-foot">
        <span className="hero-caption">{SLIDES[current].caption}</span>
        <div className="dots" role="tablist" aria-label="Choose a photo">
          {SLIDES.map((s, i) => (
            <button
              key={s.src}
              role="tab"
              aria-selected={i === current}
              aria-label={`Photo ${i + 1}: ${s.caption}`}
              className={i === current ? 'dot on' : 'dot'}
              onClick={() => setCurrent(i)}
            />
          ))}
          <button
            className="dot-pause"
            onClick={() => setPaused(!paused)}
            aria-label={paused ? 'Play slideshow' : 'Pause slideshow'}
          >
            {paused ? '▶' : '❚❚'}
          </button>
        </div>
      </div>
    </section>
  )
}

export default HeroSlider
