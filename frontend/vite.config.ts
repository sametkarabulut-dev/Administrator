import { defineConfig } from 'vite'

// Statik sunucu .geojson dosyalarını sıkıştırmıyor. GeoJSON geçerli JSON'dur.
// Sokak analizi ve ana harita aynı sürümlü adresi kullanır.
function assetFileNames(asset: { names: readonly string[] }) {
  return asset.names.some(name => name.endsWith('.geojson'))
    ? 'assets/[name]-[hash].json' : 'assets/[name]-[hash][extname]'
}

export default defineConfig({
  // Canlı önizlemede sunucu hâlâ önceki sürümün dosyalarını okuyor olabilir.
  build: {
    emptyOutDir: !process.argv.includes('--watch'),
    rolldownOptions: { output: { assetFileNames } },
  },
  worker: { rolldownOptions: { output: { assetFileNames } } },
  server: { proxy: { '/api': 'http://127.0.0.1:8000', '/city': 'http://127.0.0.1:8000' } },
})
