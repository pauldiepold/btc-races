import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { ROOT, SOURCE } from './env.ts'

/** Gehört nicht zur App: Änderungen daran brauchen keinen neuen Build. */
const NOT_APP = /^(test|docs|planning|cron-worker|scripts|\.github)\/|^[^/]+\.(md|pdf)$/

/** Arbeitsstand der App: alles, was Git kennt oder nicht ignoriert, also nie `.env` oder `.data`. */
function appFiles(): string[] {
  const listed = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], { cwd: ROOT, encoding: 'utf8' })
  return [...new Set(listed.split('\0'))]
    .filter(file => file && !NOT_APP.test(file) && !basename(file).startsWith('.env') && existsSync(join(ROOT, file)))
    .sort()
}

/** Prüfsumme des Arbeitsstands. Weicht sie vom letzten Build ab, ist er veraltet. */
export function sourceHash(): string {
  const hash = createHash('sha256')
  for (const file of appFiles()) hash.update(`${file}\0`).update(readFileSync(join(ROOT, file))).update('\0')
  return hash.digest('hex')
}

/** Legt die Kopie neu an. Nur die Caches unter `node_modules` überleben. */
export function copySource() {
  mkdirSync(join(SOURCE, 'node_modules'), { recursive: true })
  for (const entry of readdirSync(SOURCE)) {
    if (entry !== 'node_modules') rmSync(join(SOURCE, entry), { recursive: true })
  }
  for (const file of appFiles()) {
    mkdirSync(dirname(join(SOURCE, file)), { recursive: true })
    cpSync(join(ROOT, file), join(SOURCE, file))
  }
  linkPackages()

  // Tailwind überspringt, was Git ignoriert, und sucht `.gitignore` bis zum nächsten Repo aufwärts.
  // Ohne diese Grenze gälte die ganze Kopie als ignoriert, und die Klassen fehlten.
  mkdirSync(join(SOURCE, '.git'))

  writeFileSync(join(SOURCE, '.nuxtrc'), [
    // Die Datenbank kommt erst beim Start über `DATABASE_URL`, der Build kennt keine.
    'hub.db.driver=libsql',
    'hub.db.applyMigrationsDuringBuild=false',
    // Ohne feste Pfade findet Nitro über die verlinkten Pakete das `hub:db` des Checkouts, also die
    // lokale Datenbank des Dev-Servers. `build.ts` bricht ab, falls das doch passiert.
    ...['db', 'kv'].flatMap(name => [
      `nitro.alias.@nuxthub/${name}=${join(SOURCE, 'node_modules/@nuxthub', name)}`,
      `nitro.alias.hub:${name}=${join(SOURCE, 'node_modules/@nuxthub', name)}`,
      `nitro.externals.inline[]=${join(SOURCE, 'node_modules/@nuxthub', name)}`,
    ]),
    // Hydrations-Fehler nennen so auch im Produktions-Build die Stelle.
    'vite.define.__VUE_PROD_HYDRATION_MISMATCH_DETAILS__=true',
  ].join('\n'))
}

/** Pakete einzeln verlinken: NuxtHub schreibt `hub:db` und `hub:kv` nach `node_modules/@nuxthub`, das darf nicht im Checkout landen. */
function linkPackages() {
  const from = join(ROOT, 'node_modules')
  const to = join(SOURCE, 'node_modules')
  const own = new Set(['.cache', '.vite', '@nuxthub/db', '@nuxthub/kv'])

  for (const entry of readdirSync(to)) {
    if (!own.has(entry)) rmSync(join(to, entry), { recursive: true })
  }
  const packages = readdirSync(from).flatMap(entry => entry.startsWith('@')
    ? readdirSync(join(from, entry)).map(name => `${entry}/${name}`)
    : [entry])
  for (const name of packages) {
    if (own.has(name)) continue
    mkdirSync(dirname(join(to, name)), { recursive: true })
    symlinkSync(join(from, name), join(to, name))
  }
}
