import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  base: '/v/',
  plugins: [vue()],
  server: {
    port: 5180,
    proxy: { '/vapi': { target: 'http://127.0.0.1:9200', rewrite: (p) => p.replace(/^\/vapi/, '/api') } },
  },
})
