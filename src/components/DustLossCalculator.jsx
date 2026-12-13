// DustLossCalculator.jsx — INTERACTIVE. Shows how much money dirty panels waste.
// Teaches:
//   1. "Controlled inputs" (an <input>/<select> whose value comes from state)
//   2. TWO pieces of state working together
//   3. "Derived values": numbers calculated from state on every render
//
// FLOW: move the slider or pick an option -> onChange -> setX(newValue)
//       -> React re-runs this function -> all numbers are recalculated -> screen updates.

import { useState } from 'react'
import './DustLossCalculator.css'

// Rough example numbers for Varanasi. Change them to match real conditions.
const UNITS_PER_KW_MONTH = 120 // 1 kW of panels makes about 120 units (kWh) per month
const RATE_PER_UNIT = 7         // ₹ value of one unit of electricity
const LOSS_PER_MONTH = 0.05     // panels lose about 5% output for each month without cleaning...
const MAX_LOSS = 0.25           // ...up to about 25% at most

function DustLossCalculator() {
  const [systemKw, setSystemKw] = useState(3)       // system size in kW
  const [monthsDirty, setMonthsDirty] = useState(3) // months since last cleaning

  // DERIVED VALUES, not state. Recalculated from the two states on every render.
  // Math.min picks the smaller number, so the loss never goes above MAX_LOSS.
  const lossPercent = Math.min(monthsDirty * LOSS_PER_MONTH, MAX_LOSS)
  const unitsLost = Math.round(systemKw * UNITS_PER_KW_MONTH * lossPercent)
  const moneyLostMonth = unitsLost * RATE_PER_UNIT
  const moneyLostYear = moneyLostMonth * 12

  // Formats 36000 as "36,000" (Indian style: 1,00,000)
  const format = (n) => n.toLocaleString('en-IN')

  // DEBUG TIP: uncomment to watch the values change in the browser console
  // console.log({ systemKw, monthsDirty, lossPercent, unitsLost })

  return (
    <section id="calculator" className="section calculator-section">
      <div className="container">
        <h2 className="section-title">How Much Is Dust Costing You?</h2>
        <p className="section-subtitle">
          Varanasi's dust and smog settle on panels fast. Set your system size and
          how long it's been since the last cleaning.
        </p>

        <div className="calculator-card">
          {/* htmlFor (JSX) = "for" (HTML): links the label to the input with that id */}
          <label htmlFor="kw">
            System size: <strong>{systemKw} kW</strong>
          </label>

          {/* CONTROLLED INPUT:
              value={systemKw} -> the slider shows whatever is in state
              onChange         -> runs on every move; e.target is the <input>,
                                  e.target.value is its new value (always a STRING,
                                  so Number(...) converts it) */}
          <input
            id="kw"
            type="range"
            min="1"
            max="20"
            step="1"
            value={systemKw}
            onChange={(e) => setSystemKw(Number(e.target.value))}
          />

          <label htmlFor="months" className="second-label">
            Last cleaned:
          </label>
          {/* A <select> works the same way as the slider: value + onChange */}
          <select
            id="months"
            value={monthsDirty}
            onChange={(e) => setMonthsDirty(Number(e.target.value))}
          >
            <option value="1">1 month ago</option>
            <option value="2">2 months ago</option>
            <option value="3">3 months ago</option>
            <option value="4">4 months ago</option>
            <option value="6">6+ months ago / never</option>
          </select>

          <div className="results">
            <div className="result">
              <span>Power lost to dust</span>
              {/* toFixed(0) turns 0.15 * 100 into "15" */}
              <strong className="red">{(lossPercent * 100).toFixed(0)}%</strong>
            </div>
            <div className="result">
              <span>Units wasted / month</span>
              <strong>{unitsLost} kWh</strong>
            </div>
            <div className="result">
              <span>Money lost / month</span>
              <strong className="red">₹{format(moneyLostMonth)}</strong>
            </div>
            <div className="result">
              <span>Money lost / year</span>
              <strong className="red">₹{format(moneyLostYear)}</strong>
            </div>
          </div>

          <a href="#plans" className="btn btn-primary calculator-cta">
            See cleaning plans
          </a>

          <p className="disclaimer">
            *Rough estimate. Actual loss depends on roof angle, season, pollution and nearby construction.
          </p>
        </div>
      </div>
    </section>
  )
}

export default DustLossCalculator
