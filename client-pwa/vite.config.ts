import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src/modules/offline-sync',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      injectRegister: null,
      manifest: false, // public/manifest.json
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,svg,png,wav,mp3,m4a,woff2,json}'],
        // The PDF library is only for the teacher PC, so tablets do not download it.
        globIgnores: ['**/pdf-*.js', '**/html2canvas*.js', '**/purify*.js'],
        maximumFileSizeToCacheInBytes: 5_000_000,
      },
    }),
  ],
  build: { assetsInlineLimit: 8192, chunkSizeWarningLimit: 900 },
  server: { proxy: { '/api': 'http://localhost:3000' } },
});
