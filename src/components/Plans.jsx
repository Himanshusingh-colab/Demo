// Plans.jsx — pricing cards. NEW concepts:
//   1. State that switches the whole price list (a "toggle")
//   2. Objects with several prices, chosen by the current state
//   3. Adding a CSS class conditionally (the "popular" plan)
//
// NOTE: the prices are PLACEHOLDERS. Replace them with your real prices.

import { useState } from 'react'
import './Plans.css'

const plans = [
  {
    name: 'One-Time Clean',
    prices: { small: 499, large: 899 }, // small = up to 5 kW, large = 5–10 kW
    period: 'per visit',
    features: ['Full panel cleaning', 'Visual inspection', 'Before/after photos'],
  },
  {
    name: 'Quarterly Care',
    prices: { small: 1699, large: 2999 },
    period: 'per year (4 visits)',
    features: ['4 cleanings a year', 'Inverter & wiring check', 'Output report each visit', 'Priority booking'],
    popular: true, // this plan gets highlighted
  },
  {
    name: 'Monthly AMC',
    prices: { small: 4499, large: 7999 },
    period: 'per year (12 visits)',
    features: ['12 cleanings a year', 'Full health check-up', 'Free minor repairs', 'Same-day breakdown visit'],
  },
]

function Plans() {
  // Which system size is selected: 'small' or 'large'
  const [size, setSize] = useState('small')

  return (
    <section id="plans" className="section plans-section">
      <div className="container">
        <h2 className="section-title">Simple, Honest Pricing</h2>
        <p className="section-subtitle">No hidden charges. Free inspection on your first visit.</p>

        {/* TOGGLE: two buttons that set the same state to different values.
            The button that matches the current state gets the "active" class. */}
        <div className="size-toggle">
          <button
            className={size === 'small' ? 'active' : ''}
            onClick={() => setSize('small')}
          >
            Up to 5 kW
          </button>
          <button
            className={size === 'large' ? 'active' : ''}
            onClick={() => setSize('large')}
          >
            5 – 10 kW
          </button>
        </div>

        <div className="plans-grid">
          {plans.map((plan) => (
            <div key={plan.name} className={`plan-card ${plan.popular ? 'popular' : ''}`}>
              {/* && shows the badge ONLY for the plan with popular: true */}
              {plan.popular && <span className="popular-badge">Most Popular</span>}
              <h3>{plan.name}</h3>
              <p className="price">
                {/* plan.prices[size] reads prices.small or prices.large,
                    depending on the current state */}
                ₹{plan.prices[size].toLocaleString('en-IN')}
                <span> {plan.period}</span>
              </p>
              <ul>
                {plan.features.map((f) => (
                  <li key={f}>✔ {f}</li>
                ))}
              </ul>
              <a href="#contact" className="btn btn-primary">Choose plan</a>
            </div>
          ))}
        </div>
        <p className="plans-note">Above 10 kW or a commercial site? Contact us for a custom quote.</p>
      </div>
    </section>
  )
}

export default Plans
