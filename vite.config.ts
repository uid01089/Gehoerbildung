import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: '/Gehoerbildung/',
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Gehörbildung',
        short_name: 'Gehörbildung',
        description:
          'Gehörbildungs-App: Töne auf der Klaviertastatur erkennen, Versuche und Treffer werden pro Sitzung gezählt.',
        lang: 'de',
        dir: 'ltr',
        start_url: '/Gehoerbildung/',
        scope: '/Gehoerbildung/',
        display: 'standalone',
        orientation: 'any',
        background_color: '#101820',
        theme_color: '#101820',
        icons: [
          {
            src: '/Gehoerbildung/icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/Gehoerbildung/icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/Gehoerbildung/icons/icon-maskable-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: '/Gehoerbildung/icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest,mp3}'],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
      },
      devOptions: { enabled: true },
    }),
  ],
  server: { port: 5173 },
});
