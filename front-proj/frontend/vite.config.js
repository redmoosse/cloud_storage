import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  server: {
    allowedHosts: ['cloudstorage.easyinfra.duckdns.org'],
    proxy: {
      '/api': 'http://api:5000'
    }
  }
})