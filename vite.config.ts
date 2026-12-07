import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/zod/')) return 'validation'
          if (id.includes('/node_modules/framer-motion/') || id.includes('/node_modules/motion-')) return 'motion'
        },
      },
    },
  },
  plugins: [
    react(),
    tailwind(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      manifest: {
        id: '/',
        name: 'Tempo • Latihan Half Marathon',
        short_name: 'Tempo',
        description: 'Rencana latihan half marathon untuk pelari pemula.',
        lang: 'id',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#f8f7f4',
        theme_color: '#f8f7f4',
        icons: [
          { src: '/ikon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/ikon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/ikon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{html,js,css,woff2,png,svg,webp,mp4,webm,glb}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/unduhan\//],
        clientsClaim: true,
        ignoreURLParametersMatching: [/^utm_/, /^fbclid$/, /^retry$/],
        skipWaiting: true,
      },
    }),
  ],
})
