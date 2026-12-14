import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [tailwindcss(), react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    outDir: '../core/internal/ui/static',
    emptyOutDir: true,
    sourcemap: false,
    target: 'es2022',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react-dom') || id.includes('node_modules/react/')) return 'react'
          if (id.includes('node_modules/@ui-sdk/')) return 'uisdk'
          if (id.includes('node_modules/@hugeicons/')) return 'icons'
          if (id.includes('src/components/liquid-glass/')) return 'liquid-glass'
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:8080',
      '/feeds': 'http://127.0.0.1:8080',
      '/vfeeds': 'http://127.0.0.1:8080',
      '/media': 'http://127.0.0.1:8080',
      '/opml.xml': 'http://127.0.0.1:8080',
      '/health': 'http://127.0.0.1:8080',
    },
  },
})
