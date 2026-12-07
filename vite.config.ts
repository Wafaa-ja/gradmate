import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { offline } from './offline.plugin.mjs'

export default defineConfig({
  plugins: [react(), offline()],
  server: { host: true, port: 5173 },
  build: {
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      output: {
        manualChunks: (id: string) =>
          id.includes('node_modules/three/') ? 'three' : id.includes('@react-three') || id.includes('three-stdlib') ? 'r3f' : undefined,
      },
    },
  },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
})
