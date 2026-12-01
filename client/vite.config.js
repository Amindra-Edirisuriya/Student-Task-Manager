import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Backend dev port: 5000 by default. On macOS (AirPlay uses 5000) run the server with PORT=5001 and set VITE_BACKEND_PORT=5001.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': `http://localhost:${process.env.VITE_BACKEND_PORT || 5000}` } },
})
