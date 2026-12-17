import { defineConfig } from 'vite'

export default defineConfig({
  server: { proxy: { '/api': 'http://127.0.0.1:8000', '/city': 'http://127.0.0.1:8000' } },
})
