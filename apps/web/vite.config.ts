import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@finchart/indicator-standard': fileURLToPath(new URL('../../node_modules/lightweight-charts-indicators/dist/loader/chunks', import.meta.url)),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/react/') || id.includes('/node_modules/react-dom/')) return 'react-vendor'
          if (id.includes('/node_modules/lightweight-charts-indicators/')) return 'chart-indicators'
          if (id.includes('/node_modules/lightweight-charts/')) return 'chart-core'
          if (id.includes('/node_modules/oakscriptjs/')) return 'indicator-engine'
          if (id.includes('/node_modules/dexie/')) return 'storage-vendor'
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
  },
})
