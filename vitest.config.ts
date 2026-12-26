import { resolve } from 'node:path'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Für die E-Mail-Vorlagen, mit denselben Einstellungen wie im Build (`nuxt-email-renderer`)
  plugins: [vue({ template: { compilerOptions: { whitespace: 'preserve' } } })],
  resolve: {
    alias: {
      '~~': resolve(import.meta.dirname),
      '~~/': resolve(import.meta.dirname, './'),
      '#imports': resolve(import.meta.dirname, 'test/helpers/nuxt-imports.ts'),
    },
  },
  test: {
    include: ['test/unit/**/*.{test,spec}.ts'],
    environment: 'node',
    setupFiles: ['./test/setup.ts'],
    // Enthält `.vue`-Dateien, die Node nicht selbst laden kann.
    server: { deps: { inline: ['nuxt-email-renderer'] } },
  },
})
