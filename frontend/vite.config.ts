import { defineConfig } from 'vite'

export default defineConfig({
  // Canlı önizlemede sunucu hâlâ önceki sürümün dosyalarını okuyor olabilir.
  build: { emptyOutDir: !process.argv.includes('--watch') },
  server: { proxy: { '/api': 'http://127.0.0.1:8000', '/city': 'http://127.0.0.1:8000' } },
})
