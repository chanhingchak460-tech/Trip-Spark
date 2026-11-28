import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base: './' 讓建置產物可直接部署到 GitHub Pages 的子路徑，或任何靜態託管。
// Static-only build: no runtime API, no secrets.
export default defineConfig({
  base: './',
  plugins: [react()],
})
