// App.jsx — the PARENT component. It doesn't draw much itself;
// it puts the page sections (child components) in order from top to bottom.
//
// A "component" is a JavaScript function that returns JSX (HTML-like code).
// Its name must start with a Capital letter, and you use it like an HTML tag: <Navbar />
//
// To reorder the page, move these lines. To remove a section, delete its line.

import Navbar from './components/Navbar.jsx'
import Hero from './components/Hero.jsx'
import Services from './components/Services.jsx'
import DustLossCalculator from './components/DustLossCalculator.jsx'
import Plans from './components/Plans.jsx'
import Testimonials from './components/Testimonials.jsx'
import ContactForm from './components/ContactForm.jsx'
import Footer from './components/Footer.jsx'

function App() {
  // A component can return only ONE outer element. <> ... </> is a "Fragment":
  // an invisible wrapper that groups elements without adding an extra <div>.
  return (
    <>
      <Navbar />
      {/* <main> is the semantic HTML tag for the page's main content */}
      <main>
        <Hero />
        <Services />
        <DustLossCalculator />
        <Plans />
        <Testimonials />
        <ContactForm />
      </main>
      <Footer />
    </>
  )
}

// "export default" lets other files import this component (main.jsx does)
export default App
