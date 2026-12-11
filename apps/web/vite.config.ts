import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: '/canastra-rs/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Canastra do RS',
        short_name: 'Canastra',
        description: 'As cinco canastras do Rio Grande do Sul para jogar contra bots, mesmo sem internet.',
        lang: 'pt-BR',
        theme_color: '#1d4a37',
        background_color: '#1d4a37',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/canastra-rs/',
        scope: '/canastra-rs/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
      },
    }),
  ],
});
