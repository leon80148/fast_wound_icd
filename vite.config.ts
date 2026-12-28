import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  base: process.env.VITE_BASE_PATH ?? './',
  plugins: [vue()],
  build: {
    outDir: 'dist',
    // catalog.json bundles 33,513 official ICD-10-CM records offline (~6.7 MB raw, ~413 KB gzip).
    chunkSizeWarningLimit: 8000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('shared-data/trauma/catalog.json')) return 'trauma-catalog'
          if (id.includes('node_modules/element-plus') || id.includes('node_modules/@element-plus')) {
            return 'element-plus'
          }
          if (id.includes('node_modules/vue') || id.includes('node_modules/@vue')) {
            return 'vue'
          }
        },
      },
    },
  },
})
