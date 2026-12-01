import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    // The 3D chunk (three.js + react-three, ~830 kB raw / ~225 kB gzipped) is
    // lazy-loaded only on screens that show 3D, so it's allowed to be big.
    // Don't add manualChunks for it: that makes index.html preload it on every page.
    chunkSizeWarningLimit: 900,
  },
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true
      }
    }
  }
})
