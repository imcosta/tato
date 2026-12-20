import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';
import { existsSync, readFileSync } from 'node:fs';

// With DEV_HTTPS=1 and a certificate in .cert/ (not in the repository) the server speaks https: a tablet on the
// local network only gets the microphone from a secure address.
const https = process.env.DEV_HTTPS && existsSync('.cert/key.pem')
  ? { key: readFileSync('.cert/key.pem'), cert: readFileSync('.cert/cert.pem') }
  : undefined;

export default defineConfig({
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(process.env.APP_VERSION ?? JSON.parse(readFileSync('package.json', 'utf8')).version),
    __BUILD_DAY__: JSON.stringify(new Date().toISOString().slice(0, 10)),
  },
  server: { https },
  preview: { https },
  build: { chunkSizeWarningLimit: 2500 },
  plugins: [
    VitePWA({
      // 'prompt': a new version waits until the game applies it (src/data/update.ts), never in the middle of a game.
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['worklets/*.js', 'icons/*.png', 'art/*.png', 'sound/**/*.mp3'],
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,mp3,webmanifest}'], maximumFileSizeToCacheInBytes: 6_000_000 },
      manifest: {
        // A manifest has one language, so the name is the one every language shares.
        name: 'Tato',
        short_name: 'Tato',
        description: 'A touch-and-play game for young children who do not talk much yet.',
        lang: 'en',
        display: 'fullscreen',
        orientation: 'landscape',
        background_color: '#bfe3f5',
        theme_color: '#e5383b',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
    }),
  ],
  test: { include: ['tests/**/*.test.ts'] },
});
