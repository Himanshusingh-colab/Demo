// business.js — your contact details and service areas, used across the website.
// Change them here and every page updates.

export const BUSINESS = {
  name: 'Kaushiki Solar',
  // TODO: put your real numbers and email here
  phone: '+91 6392100667',
  whatsapp: '916392100667', // country code + number, no spaces or +
  email: 'singhhimanshurk024@gmail.com',
}

export const DISTRICTS = {
  Varanasi: ['Sigra', 'Lanka', 'Bhelupur', 'Cantonment', 'Sarnath', 'Shivpur', 'Pandeypur', 'Lahartara'],
  Ghazipur: ['Ghazipur city', 'Saidpur', 'Zamania', 'Mohammadabad', 'Jakhania', 'Kasimabad'],
}

export const CUSTOMER_TYPES = ['Residential', 'Housing society', 'Commercial', 'Industrial', 'Institution']

// Slideshow on the home page. Photos are in public/slides/. Credits appear in the footer.
export const SLIDES = [
  {
    src: '/slides/solar-panels.jpg',
    alt: 'A row of blue solar panels under a clear sky',
    caption: 'High-efficiency solar panels',
    credit: 'Grendelkhan, CC BY-SA 4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Ground_mounted_solar_panels.gk.jpg',
  },
  {
    src: '/slides/roof-panels.jpg',
    alt: 'Solar panels covering a house roof',
    caption: 'Your roof, working for you',
    credit: 'Public domain',
    source: 'https://commons.wikimedia.org/wiki/File:Solar_panels_on_a_roof.jpg',
  },
  {
    src: '/slides/rooftops-india.jpg',
    alt: 'Indian city rooftops with solar panels on the terraces',
    caption: 'Rooftop solar on Indian homes',
    credit: 'Nizil Shah, CC BY-SA 4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Rooftop_Solar_panels_on_homes_in_Mehsana,_Gujarat,_India_(30891).jpg',
  },
  {
    src: '/slides/kashi-ghats.jpg',
    alt: 'The ghats of Kashi on the Ganga in Varanasi',
    caption: 'Proudly serving Kashi',
    credit: 'Vyacheslav Argenberg, CC BY 4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Varanasi,_India,_Ganges_River,_ghats,_temples_and_embankments.jpg',
  },
]
