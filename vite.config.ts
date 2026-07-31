import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { tripConfig } from './src/config/trip'

// The PWA manifest is generated from src/config/trip.ts so the whole
// app rebrands from that single file.
const manifest = JSON.stringify(
  {
    name: tripConfig.appName,
    short_name: tripConfig.shortName,
    description: tripConfig.description,
    theme_color: tripConfig.themeColor,
    background_color: tripConfig.themeColor,
    display: 'standalone',
    orientation: 'portrait',
    scope: '/',
    start_url: '/',
    icons: [
      { src: '/icons/icon.svg', sizes: '512x512', type: 'image/svg+xml', purpose: 'any' },
      { src: '/icons/icon.svg', sizes: '512x512', type: 'image/svg+xml', purpose: 'maskable' },
    ],
  },
  null,
  2,
)

function tripConfigTemplate(): Plugin {
  return {
    name: 'trip-config-template',
    transformIndexHtml(html) {
      return html
        .replaceAll('%APP_NAME%', tripConfig.appName)
        .replaceAll('%THEME_COLOR%', tripConfig.themeColor)
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] === '/manifest.webmanifest') {
          res.setHeader('Content-Type', 'application/manifest+json')
          res.end(manifest)
          return
        }
        next()
      })
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: manifest })
    },
  }
}

export default defineConfig({
  plugins: [react(), tripConfigTemplate()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
