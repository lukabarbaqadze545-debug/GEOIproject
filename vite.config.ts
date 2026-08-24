import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: null,
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png', 'robots.txt'],
      manifest: {
        id: '/',
        name: 'GEOI Training OS',
        short_name: 'GEOI OS',
        description:
          'ლოკალური სასწავლო სისტემა ინფორმატიკის საქართველოს ოლიმპიადისთვის: დღის მიზნები, ამოცანები, ტურნირები, შეცდომების ჟურნალი, ანგარიშები და ანალიტიკა.',
        lang: 'ka',
        dir: 'ltr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        display_override: ['window-controls-overlay', 'standalone', 'minimal-ui'],
        orientation: 'any',
        theme_color: '#0b0f14',
        background_color: '#0b0f14',
        categories: ['education', 'productivity'],
        icons: [
          { src: '/icons/pwa-64.png', sizes: '64x64', type: 'image/png' },
          { src: '/icons/pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/pwa-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
        shortcuts: [
          { name: 'დღეს', short_name: 'დღეს', url: '/daily', description: 'გახსენი დღევანდელი სასწავლო გეგმა' },
          { name: 'ამოცანები', short_name: 'ამოცანები', url: '/problems', description: 'ამოცანების აღრიცხვა' },
          { name: 'ტურნირის რეჟიმი', short_name: 'ტურნირი', url: '/contest', description: 'დაიწყე დროზე გათვლილი ტურნირი' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        // The app shell is served for every navigation so client-side routing
        // keeps working offline. API-less app => no network-first data routes.
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/_/, /\/[^/?]+\.[^/]+$/],
        cleanupOutdatedCaches: true,
        clientsClaim: false,
        skipWaiting: false,
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.destination === 'font',
            handler: 'CacheFirst',
            options: {
              cacheName: 'geoi-fonts',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: ({ request }) => request.destination === 'image',
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'geoi-images',
              expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 30 },
            },
          },
        ],
      },
      devOptions: {
        enabled: false,
        type: 'module',
      },
    }),
  ],
  build: {
    target: 'es2022',
    sourcemap: false,
    // Chunking is left to the bundler: the two heavyweight dependencies
    // (the TipTap editor and the Word exporter) are behind dynamic imports,
    // so they are split out automatically and never block first paint.
  },
});
