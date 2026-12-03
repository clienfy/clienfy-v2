import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// VITE_BASE=/nombre-del-repo/ lo pone el workflow de GitHub Pages
export default defineConfig({
  base: process.env.VITE_BASE || '/',
  plugins: [react()],
})
