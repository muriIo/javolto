import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Relative addresses, so the app works at any path. The site address itself must never change (ADR-0002).
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Já Volto',
        short_name: 'Já Volto',
        description: 'Guarda o jogo de tabuleiro para continuar depois.',
        lang: 'pt-BR',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#ffcf24',
        background_color: '#ffcf24',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      // Everything is stored on the phone, so the app opens with no internet.
      workbox: { globPatterns: ['**/*.{js,css,html,webp,png,woff2}'] },
    }),
  ],
  test: { include: ['src/**/*.test.ts'] },
})
