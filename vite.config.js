import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import vue from '@vitejs/plugin-vue'

// The web build is served from GitHub Pages under /Little_Hanzi_Chinese/,
// while the Android app bundles the same files from the site root and does
// not need a service worker.
export default defineConfig(({ mode }) => {
  const isCapacitor = mode === 'capacitor'

  return {
    plugins: [
      vue(),
      ...(isCapacitor
        ? []
        : [
            VitePWA({
              registerType: 'autoUpdate',
              includeAssets: [
                'icons/favicon-196.png',
                'icons/apple-icon-180.png',
                'vendor/zxing_reader.wasm',
              ],
              workbox: {
                globPatterns: ['**/*.{js,css,html,ico,png,svg,wasm}'],
              },
              manifest: {
                name: 'Little Hanzi Chinese',
                short_name: 'Chinese',
                description:
                  'Chinese reading tool with pinyin alongside each word',
                theme_color: '#f4f7fa',
                background_color: '#f4f7fa',
                display: 'standalone',
                scope: '/Little_Hanzi_Chinese/',
                start_url: '/Little_Hanzi_Chinese/',
                icons: [
                  {
                    src: 'icons/manifest-icon-192.maskable.png',
                    sizes: '192x192',
                    type: 'image/png',
                    purpose: 'any',
                  },
                  {
                    src: 'icons/manifest-icon-192.maskable.png',
                    sizes: '192x192',
                    type: 'image/png',
                    purpose: 'maskable',
                  },
                  {
                    src: 'icons/manifest-icon-512.maskable.png',
                    sizes: '512x512',
                    type: 'image/png',
                    purpose: 'any',
                  },
                  {
                    src: 'icons/manifest-icon-512.maskable.png',
                    sizes: '512x512',
                    type: 'image/png',
                    purpose: 'maskable',
                  },
                ],
              },
            }),
          ]),
    ],
    base: isCapacitor ? '/' : '/Little_Hanzi_Chinese/',
    build: {
      outDir: 'dist',
      assetsDir: 'assets',
      emptyOutDir: true,
      sourcemap: !isCapacitor,
      timeout: 120000,
    },
    server: {
      port: 3000,
      open: true,
      host: '0.0.0.0',
    },
  }
})
