import { generateKeyPairSync } from 'node:crypto'
import { join, resolve } from 'node:path'

/** Checkout, in dem das Harness läuft: jeder Worktree hat sein eigenes. */
export const ROOT = resolve(import.meta.dirname, '../..')
/** Alles, was das Harness schreibt. Von Git ignoriert. */
export const OUT = join(ROOT, '.browser')
/** Kopie des Arbeitsstands, in der gebaut wird. So bleiben `.nuxt` und `node_modules` des Dev-Servers unberührt. */
export const SOURCE = join(OUT, 'source')
export const BUILD_STAMP = join(OUT, 'build-stamp')
/** Fester Platz für Wegwerf-Skripte. */
export const SCRIPTS = join(OUT, 'scripts')
export const SHOTS = join(OUT, 'shots')

export const PORT = Number(process.env.BROWSER_PORT ?? 4180)
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) {
  throw new Error(`BROWSER_PORT muss zwischen 1024 und 65535 liegen: ${process.env.BROWSER_PORT}`)
}
export const BASE_URL = `http://localhost:${PORT}`

/** Laufzeit-Ordner des Servers, je Port einer: Kopie des Builds, Datenbank, KV, Log. */
export const RUN = join(OUT, `run-${PORT}`)
export const DATABASE_URL = `file:${join(RUN, 'test.db')}`
export const SERVER_LOG = join(RUN, 'server.log')

/** Was Build und Server aus der Shell brauchen. Alles andere (`NUXT_*`, `CLOUDFLARE_*` …) bleibt draußen. */
const SHELL_ENV = ['PATH', 'HOME', 'USER', 'TMPDIR']

/** Vollständige Umgebung für Build und Server, nur mit Testwerten. */
export function testEnv(): Record<string, string> {
  const shell = SHELL_ENV.flatMap(key => process.env[key] ? [[key, process.env[key]]] : [])
  return {
    ...Object.fromEntries(shell),
    LANG: 'C.UTF-8',
    TZ: 'Europe/Berlin',
    NODE_ENV: 'production',
    NUXT_TELEMETRY_DISABLED: '1',
    NITRO_PRESET: 'node-server',
    HOST: '127.0.0.1',
    PORT: String(PORT),
    DATABASE_URL,
    NUXT_APP_SECRET: 'browser-harness-secret-0123456789abcdef',
    NUXT_SITE_URL: BASE_URL,
    NUXT_PUBLIC_SITE_URL: BASE_URL,
    NUXT_CRON_TOKEN: 'browser-harness-cron-token',
    NUXT_CAMPAI_API_KEY_CONTACTS: '',
    NUXT_CAMPAI_ORG_ID: '',
    NUXT_LADV_API_KEY: '',
    NUXT_EMAIL_PROVIDER: 'console',
    NUXT_EMAIL_TEST_MODE: 'true',
    NUXT_EMAIL_TEST_ADDRESS: 'test@example.invalid',
    NUXT_EMAIL_SENDER_ADDRESS: 'app@example.invalid',
    NUXT_PUBLIC_TURNSTILE_SITE_KEY: '1x00000000000000000000AA',
    NUXT_TURNSTILE_SECRET_KEY: '1x0000000000000000000000000000000AA',
    ...vapidKeys(),
  }
}

/** Bei jedem Start neu: Damit lässt sich keine echte Push-Nachricht verschicken. */
function vapidKeys() {
  const { x, y, d } = generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ format: 'jwk' })
  const point = Buffer.concat([Buffer.from([4]), Buffer.from(x!, 'base64url'), Buffer.from(y!, 'base64url')])
  return { NUXT_PUBLIC_VAPID_PUBLIC_KEY: point.toString('base64url'), NUXT_VAPID_PRIVATE_KEY: d! }
}
