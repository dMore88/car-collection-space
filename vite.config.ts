import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // three.js + drei sit in one lazy chunk (~950 kB) on purpose.
  build: { chunkSizeWarningLimit: 1200 },
})
