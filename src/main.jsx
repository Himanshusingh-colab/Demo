// main.jsx — the ENTRY POINT. index.html loads this file first.
// Its only job is to start React and put our <App /> inside <div id="root">.

import { StrictMode } from 'react' // dev-only helper that warns about common mistakes
import { createRoot } from 'react-dom/client' // connects React to the real browser page (the DOM)
import './index.css' // global styles: colours, fonts, shared classes
import App from './App.jsx' // our whole website lives in App
import AdminApp from './admin/AdminApp.jsx' // team panel, opened at /admin

// 1. document.getElementById('root') finds <div id="root"> in index.html
// 2. createRoot(...) tells React "you control this div from now on"
// 3. .render(...) draws <App /> inside it
//
// If the address is /admin or /technician (e.g. http://localhost:5173/technician)
// we show the team panel instead of the public website. Admins and technicians
// use the same login; what they see depends on their role.
const isAdmin = /^\/(admin|technician)/.test(window.location.pathname)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isAdmin ? <AdminApp /> : <App />}
  </StrictMode>,
)
