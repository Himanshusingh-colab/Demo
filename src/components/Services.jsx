// Services.jsx — what the company offers. Shows PROPS: passing data
// from a parent component to a child component.

import './Services.css'

const services = [
  { icon: '💧', title: 'Panel Cleaning', text: 'Soft-brush and demineralised-water cleaning that removes dust and droppings without scratching the glass.' },
  { icon: '🔍', title: 'Health Check-up', text: 'We check output, wiring, MC4 connectors and earthing, then give you a simple report.' },
  { icon: '⚡', title: 'Inverter Service', text: 'Error-code diagnosis, firmware checks and cooling-fan cleaning for on-grid and hybrid inverters.' },
  { icon: '🔧', title: 'Repair & Replacement', text: 'Broken panels, burnt connectors, loose mounting and damaged cables fixed quickly.' },
  { icon: '🐦', title: 'Bird & Monkey Guard', text: 'Mesh guards that stop pigeons nesting and monkeys damaging the panels and cables.' },
  { icon: '📅', title: 'Yearly AMC', text: 'Scheduled cleanings and check-ups all year at a fixed price, so you never have to remember.' },
]

// CHILD component. "Props" are like function arguments for components.
// { icon, title, text } is "destructuring": it pulls those values out of the props object.
// Without destructuring you'd write props.icon, props.title, props.text.
function ServiceCard({ icon, title, text }) {
  return (
    <div className="service-card">
      <div className="service-icon">{icon}</div>
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  )
}

// PARENT component: loops over the data and passes each item as props.
function Services() {
  return (
    <section id="services" className="section">
      <div className="container">
        <h2 className="section-title">Our Services</h2>
        <p className="section-subtitle">
          Everything your rooftop solar system needs to keep producing at full power, year after year.
        </p>

        <div className="services-grid">
          {services.map((s) => (
            // Same as: <ServiceCard icon={s.icon} title={s.title} text={s.text} />
            <ServiceCard key={s.title} icon={s.icon} title={s.title} text={s.text} />
          ))}
        </div>
      </div>
    </section>
  )
}

export default Services
