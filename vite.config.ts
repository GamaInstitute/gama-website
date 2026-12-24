import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { isoDay } from './src/lib/formatDate'

// The day the site is built (local time, YYYY-MM-DD), read once so the prerender and the client
// bundle agree: pages render it until hydration, then today's date (D-22). See src/types/build.d.ts.
const BUILD_DATE = isoDay(new Date())

export default defineConfig({
  base: process.env.VITE_BASE_URL ?? '/',
  plugins: [react()],
  define: {
    __BUILD_DATE__: JSON.stringify(BUILD_DATE),
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  ssgOptions: {
    script: 'async',
    formatting: 'minify',
  },
  ssr: {
    noExternal: ['react-helmet-async'],
  },
})
