import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { sitePages } from './scripts/site-pages.tsx'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), sitePages()],
  // The module worker needs UPNG's bundled CommonJS path to load pako.
  worker: { format: 'es' },
})
