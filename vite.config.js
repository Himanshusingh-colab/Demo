import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // During development, any request to /api/... is forwarded to the
    // backend server (npm run server) running on port 3001.
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
})
