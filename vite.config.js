import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [tailwindcss(),react()],
  // Dev-only proxy to the live API. The backend's CORS allow-list 500s on
  // unknown origins (localhost included), so proxying keeps dev same-origin.
  server: {
    proxy: {
      "/api": { target: "https://chatakh-creations.onrender.com", changeOrigin: true, secure: true },
      "/uploads": { target: "https://chatakh-creations.onrender.com", changeOrigin: true, secure: true },
    },
  },
})
