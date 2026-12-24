import { join } from 'node:path'
import { defineConfig } from '@playwright/test'
import { BASE_URL, OUT, PORT, ROOT, SCRIPTS } from './env.ts'

export default defineConfig({
  outputDir: join(OUT, `results-${PORT}`),
  // Mehr verfälscht auf dem Entwicklungsrechner die Laufzeiten.
  workers: 3,
  fullyParallel: true,
  reporter: 'list',
  timeout: 30_000,
  use: {
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    actionTimeout: 10_000,
    navigationTimeout: 15_000,
  },
  projects: [
    /** Die dauerhaften Abläufe */
    { name: 'flows', testDir: join(import.meta.dirname, 'flows') },
    /** Wegwerf-Skripte einzelner Tickets, nie eingecheckt */
    { name: 'scripts', testDir: SCRIPTS, testMatch: '**/*.ts' },
  ],
  webServer: {
    command: 'node test/browser/server.ts',
    cwd: ROOT,
    env: { BROWSER_QUIET: '1' },
    url: `${BASE_URL}/login`,
    // Nie einen fremden Server prüfen, der zufällig auf dem Port läuft.
    reuseExistingServer: false,
    timeout: 60_000,
  },
})
