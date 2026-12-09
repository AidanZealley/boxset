import { resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const server = `http://127.0.0.1:${process.env.PORT ?? 4320}`

export default defineConfig({
  root: 'src/web',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': resolve(import.meta.dirname, 'src/web') },
  },
  build: { outDir: resolve(import.meta.dirname, 'dist'), emptyOutDir: true },
  server: {
    // Reachable over the LAN and tailnet, where the TV and reviewers are.
    host: true,
    allowedHosts: ['.ts.net'],
    port: 5180,
    strictPort: true,
    // The server owns the display; the page talks only to it, same origin
    // in dev as in production.
    proxy: {
      '/state': server,
      '/mcp': server,
      '/video': { target: server, ws: true },
      '/_dev': server,
    },
  },
})
