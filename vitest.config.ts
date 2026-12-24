import { resolve } from 'node:path'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      '~~': resolve(import.meta.dirname),
      '~~/': resolve(import.meta.dirname, './'),
    },
  },
  test: {
    include: ['test/unit/**/*.{test,spec}.ts'],
    environment: 'node',
    setupFiles: ['./test/setup.ts'],
  },
})
