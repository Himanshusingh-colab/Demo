import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

// Two pages:
//   /      → index.html      the customer website (React)
//   /crm/  → crm/index.html  the team CRM (login required)
export default defineConfig({
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 700, // the Firebase SDK alone is ~580 kB (175 kB gzipped)
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        crm: resolve(import.meta.dirname, 'crm/index.html'),
      },
    },
  },
})
