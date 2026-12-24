// `pnpm browser:build`: Produktions-Build des aktuellen Arbeitsstands, für alle Ports derselbe.
import { spawn } from 'node:child_process'
import { closeSync, mkdirSync, openSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { BUILD_STAMP, OUT, ROOT, SCRIPTS, SOURCE, testEnv } from './env.ts'
import { copySource, sourceHash } from './source.ts'

const LOCK = join(OUT, 'build.lock')
const LOG = join(OUT, 'build.log')

function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  }
  catch {
    return false
  }
}

function lock() {
  try {
    writeFileSync(LOCK, String(process.pid), { flag: 'wx' })
  }
  catch {
    const pid = Number(readFileSync(LOCK, 'utf8'))
    if (isRunning(pid)) {
      console.error(`In diesem Checkout läuft schon ein Build (PID ${pid}).`)
      process.exit(1)
    }
    writeFileSync(LOCK, String(process.pid))
  }
  process.on('exit', () => rmSync(LOCK, { force: true }))
}

/** Pfade von Datenbanken im Server-Code. Der Build darf keine kennen, sonst träfen Tests die lokale Datenbank des Checkouts. */
function fixedDatabases(): string[] {
  const chunks = join(SOURCE, '.output/server/chunks')
  return readdirSync(chunks, { recursive: true, encoding: 'utf8' })
    .filter(file => file.endsWith('.mjs'))
    .flatMap(file => readFileSync(join(chunks, file), 'utf8').match(/file:[^"'`\s]+\.db\b/g) ?? [])
}

mkdirSync(SCRIPTS, { recursive: true })
lock()
rmSync(BUILD_STAMP, { force: true })

const started = Date.now()
const hash = sourceHash()
copySource()

const log = openSync(LOG, 'w')
const nuxt = spawn(process.execPath, [join(ROOT, 'node_modules/nuxt/bin/nuxt.mjs'), 'build'], {
  cwd: SOURCE,
  env: testEnv(),
  stdio: ['ignore', log, log],
})
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => nuxt.kill(signal))

nuxt.on('exit', (code) => {
  closeSync(log)
  const seconds = Math.round((Date.now() - started) / 1000)
  if (code !== 0) {
    console.error(readFileSync(LOG, 'utf8').split('\n').slice(-40).join('\n'))
    console.error(`Build fehlgeschlagen nach ${seconds} s, ganzes Log: ${LOG}`)
    process.exit(1)
  }
  const foreign = fixedDatabases()
  if (foreign.length) {
    console.error(`Der Build öffnet eine fest eingetragene Datenbank statt der Test-Datenbank: ${foreign.join(', ')}`)
    process.exit(1)
  }
  writeFileSync(BUILD_STAMP, hash)
  console.log(`Build fertig in ${seconds} s`)
})
