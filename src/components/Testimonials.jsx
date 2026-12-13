// Testimonials.jsx — customer reviews. Another data + .map() example.
// NOTE: these are PLACEHOLDER sample reviews. Replace them with real customer
// reviews (with the customers' permission) before you publish the site.

import './Testimonials.css'

const reviews = [
  { name: 'Customer A', area: 'Lanka', text: 'My 5 kW system was giving low units for months. After one cleaning the generation went up noticeably.' },
  { name: 'Customer B', area: 'Sigra', text: 'They fixed a burnt connector the previous installer missed. Very professional team.' },
  { name: 'Customer C', area: 'Bhelupur', text: 'Took the quarterly plan. They come on time and send photos every visit. No more climbing on the roof myself.' },
]

function Testimonials() {
  return (
    <section id="reviews" className="section reviews-section">
      <div className="container">
        <h2 className="section-title">Trusted Across Kashi</h2>
        <p className="section-subtitle">What homeowners in Varanasi say about us.</p>

        <div className="reviews-grid">
          {reviews.map((r) => (
            // <blockquote> is the semantic HTML tag for a quotation
            <blockquote key={r.name} className="review-card">
              <div className="stars">★★★★★</div>
              <p>“{r.text}”</p>
              <footer>
                — <strong>{r.name}</strong>, {r.area}, Varanasi
              </footer>
            </blockquote>
          ))}
        </div>
      </div>
    </section>
  )
}

export default Testimonials
