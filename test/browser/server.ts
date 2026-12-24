// `pnpm browser:serve`: Build mit frischer Test-Datenbank im Vordergrund starten, Ende mit Strg+C.
// `browser:test` und `browser:run` starten und beenden ihn selbst.
import { execFileSync } from 'node:child_process'
import { appendFileSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { connect, Socket } from 'node:net'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { BASE_URL, BUILD_STAMP, PORT, RUN, SERVER_LOG, SOURCE, testEnv } from './env.ts'
import { sourceHash } from './source.ts'

if (!existsSync(BUILD_STAMP)) fail('Es gibt keinen fertigen Build. Erst `pnpm browser:build`.')
if (readFileSync(BUILD_STAMP, 'utf8') !== sourceHash()) {
  console.error('ACHTUNG: Der Code hat sich seit dem Build geändert, geprüft wird der alte Stand. Neu bauen mit `pnpm browser:build`.')
}
// Vor dem Leeren des Ordners: Er könnte einem laufenden Server gehören.
if (await isPortTaken()) fail(`Port ${PORT} ist belegt. Anderen wählen mit BROWSER_PORT=…`)

rmSync(RUN, { recursive: true, force: true })
mkdirSync(RUN, { recursive: true })
// Eigene Kopie, damit ein neuer Build einen laufenden Server nicht stört.
cpSync(join(SOURCE, '.output'), join(RUN, 'output'), { recursive: true, verbatimSymlinks: true })
// Eigener Prozess: Zwei Kopien von SQLite (Checkout und Build) in einem Prozess stören sich an derselben Datei.
execFileSync(process.execPath, [join(import.meta.dirname, 'seed.ts'), join(SOURCE, 'server/db/migrations/sqlite')], { stdio: 'inherit' })

// Der Server läuft in diesem Prozess: So bleibt nichts übrig, wenn er endet.
const env = testEnv()
const quiet = !!process.env.BROWSER_QUIET
for (const key of Object.keys(process.env)) Reflect.deleteProperty(process.env, key)
Object.assign(process.env, env)
process.chdir(RUN)
writeLog({ quiet })
blockOutsideWorld()
await import(pathToFileURL(join(RUN, 'output/server/index.mjs')).href)
console.log(`Bereit: ${BASE_URL}`)

function fail(message: string): never {
  console.error(message)
  process.exit(1)
}

function isPortTaken(): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = connect(PORT, '127.0.0.1')
    socket.on('connect', () => resolve(true)).on('error', () => resolve(false))
    socket.on('connect', () => socket.destroy())
  })
}

/** Alles, was der Server ausgibt, steht in `server.log`, auch die E-Mails. Mit `quiet` nur dort. */
function writeLog({ quiet }: { quiet: boolean }) {
  for (const stream of [process.stdout, process.stderr]) {
    const write = stream.write.bind(stream) as (...args: unknown[]) => boolean
    stream.write = (chunk: string | Uint8Array, ...rest: unknown[]) => {
      appendFileSync(SERVER_LOG, chunk)
      return quiet || write(chunk, ...rest)
    }
  }
}

/**
 * Sperrt jede Verbindung nach außen: Campai, LADV, Azure und Push-Dienste sind damit auch dann
 * unerreichbar, wenn eine Seite sie anspricht. Nur die Prüfung von Turnstile bekommt eine Antwort.
 */
function blockOutsideWorld() {
  const connectSocket = Socket.prototype.connect as (...args: unknown[]) => Socket
  Socket.prototype.connect = function (this: Socket, ...args: unknown[]) {
    // `net.connect` reicht seine Argumente schon als Liste herein.
    const [target, host] = (Array.isArray(args[0]) ? args[0] : args) as [unknown, unknown]
    const options = (typeof target === 'object' ? target : { host }) as { host?: string, path?: string }
    const name = options.path ?? (typeof options.host === 'string' ? options.host : 'localhost')
    if (['localhost', '127.0.0.1', '::1'].includes(name)) return connectSocket.apply(this, args)
    console.error(`[Harness] Verbindung nach außen gesperrt: ${name}`)
    process.nextTick(() => this.destroy(new Error(`Vom Browser-Harness gesperrt: ${name}`)))
    return this
  } as typeof Socket.prototype.connect

  const realFetch = globalThis.fetch
  globalThis.fetch = async (input, init) => {
    const url = input instanceof Request ? input.url : String(input)
    if (url === 'https://challenges.cloudflare.com/turnstile/v0/siteverify') return Response.json({ success: true })
    return realFetch(input, init)
  }
}
