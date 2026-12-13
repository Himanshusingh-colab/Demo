# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.

## Bookings & team panel

Customer bookings from the website are saved in a database (`server/data.db`).
Your team logs in at **/admin** to see and manage them until the service is closed.

```bash
# Terminal 1 — backend API (port 3001)
npm run server

# Terminal 2 — website (port 5173)
npm run dev

# Create a team login (run once per team member; re-run to reset a password)
npm run create-staff -- ravi "Ravi Kumar" StrongPassword123              # admin
npm run create-staff -- pooja "Pooja" StrongPassword123 technician       # technician
```

- Website: http://localhost:5173
- Admin panel: http://localhost:5173/admin
- Technician portal: http://localhost:5173/technician (same login page; technicians only see jobs assigned to them)

Booking status flow: **New → Assigned → In progress ⇄ Pending → Completed** (or Cancelled).
Assigning a technician moves a New booking to Assigned. Technicians can set In progress, Pending and Completed.
Every status change and note is logged with the team member's name and time.

**Production:** `npm run build && npm start` serves both the site and API on one port (3001).
Back up `server/data.db` regularly — it holds all customer data.
