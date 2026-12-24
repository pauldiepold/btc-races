import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test as base, expect, type BrowserContextOptions, type Page } from '@playwright/test'
import { encodeEventId } from '../../server/utils/sqids.ts'
import * as schema from '../../server/db/schema.ts'
import { BASE_URL, SERVER_LOG, SHOTS } from './env.ts'
import { EVENTS, openDatabase, PEOPLE, type EventKey, type Person } from './seed.ts'

export { expect, schema }
export { EVENTS, PEOPLE, POSTS } from './seed.ts'

/** Test-Datenbank des laufenden Servers, zum Lesen und Ändern. Nie die lokale oder eine Remote-D1. */
export const { db } = openDatabase()

export type Visitor = Person | 'guest'

export type ViewOptions = BrowserContextOptions & {
  /** Standard 360, darunter die Desktop-Ansicht mit 1280 */
  width?: number
  height?: number
  colorScheme?: 'dark' | 'light'
}

const PHONE = { width: 360, height: 780 }
const DESKTOP = { width: 1280, height: 860 }

type Harness = {
  /** Neuer, eigener Browser-Kontext, fertig eingeloggt. Ohne Angaben 360 px dunkel. */
  openAs: (visitor: Visitor, options?: ViewOptions) => Promise<Page>
  /** Erwartete Konsolenfehler, etwa wenn ein Skript eine Anfrage absichtlich scheitern lässt. */
  ignoreProblems: (pattern: RegExp) => void
}

export const test = base.extend<Harness & { problems: { found: string[], ignored: RegExp[] } }>({
  // eslint-disable-next-line no-empty-pattern
  problems: [async ({}, use) => {
    const problems = { found: [] as string[], ignored: [] as RegExp[] }
    await use(problems)
    const left = problems.found.filter(text => !problems.ignored.some(pattern => pattern.test(text)))
    expect(left, 'Fehler in der Browser-Konsole oder beim Hydrieren').toEqual([])
  }, { auto: true }],

  ignoreProblems: async ({ problems }, use) => {
    await use(pattern => void problems.ignored.push(pattern))
  },

  openAs: async ({ browser, problems }, use) => {
    const contexts: { close: () => Promise<void> }[] = []
    await use(async (visitor, { width = PHONE.width, height, colorScheme = 'dark', ...options } = {}) => {
      const phone = width < 700
      const context = await browser.newContext({
        baseURL: BASE_URL,
        viewport: { width, height: height ?? (phone ? PHONE : DESKTOP).height },
        isMobile: phone,
        hasTouch: phone,
        colorScheme,
        locale: 'de-DE',
        timezoneId: 'Europe/Berlin',
        ...options,
      })
      contexts.push(context)

      // Nur der eigene Server ist erreichbar. Turnstile bekommt einen Ersatz, der sofort zustimmt.
      await context.route(url => url.origin !== BASE_URL && url.protocol.startsWith('http'), route => route.abort())
      await context.route('https://challenges.cloudflare.com/turnstile/**', route => route.fulfill({
        contentType: 'text/javascript',
        headers: { 'access-control-allow-origin': '*' },
        body: TURNSTILE_STUB,
      }))
      // Die App hat eine eigene Einstellung für hell und dunkel, die dem Browser vorgeht.
      await context.addInitScript((mode) => {
        if (location.protocol.startsWith('http')) localStorage.setItem('nuxt-color-mode', mode)
      }, colorScheme)

      const report = (page: Page | null, text: string) => problems.found.push(`[${visitor}] ${page?.url() ?? ''}: ${text}`)
      context.on('console', (message) => {
        if (message.type() !== 'error' && !/hydration/i.test(message.text())) return
        const source = message.location().url
        report(message.page(), source ? `${message.text()} (${source})` : message.text())
      })
      context.on('weberror', error => report(error.page(), String(error.error())))

      if (visitor !== 'guest') {
        const response = await context.request.get(await createLoginLink(visitor), { maxRedirects: 0 })
        expect(response.headers().location, `Login als ${visitor}`).toBe('/')
      }
      return context.newPage()
    })
    for (const context of contexts) await context.close()
  },
})

const TURNSTILE_STUB = `{
  let confirm
  const reset = () => setTimeout(() => confirm('test-token'))
  window.turnstile = {
    render(element, options) { confirm = options.callback; reset(); return 'test' },
    reset,
    remove() {},
  }
}`

/** Seite aufrufen und warten, bis sie hydriert ist: Vorher gehen Klicks verloren. */
export async function visit(page: Page, path: string) {
  const response = await page.goto(path)
  await hydrated(page)
  return response
}

export async function hydrated(page: Page) {
  await page.waitForFunction(() => {
    const root = document.querySelector('#__nuxt') as Element & { __vue_app__?: { $nuxt?: { isHydrating?: boolean } } } | null
    return root?.__vue_app__?.$nuxt?.isHydrating === false
  })
}

export const eventPath = (key: EventKey) => `/${encodeEventId(EVENTS[key].id)}`

/** Login-Link ohne den Weg über Formular und E-Mail. */
export async function createLoginLink(person: Person): Promise<string> {
  const token = randomBytes(16).toString('base64url')
  await db.insert(schema.authTokens).values({ token, userId: PEOPLE[person].id, expiresAt: new Date(Date.now() + 15 * 60_000) })
  return `${BASE_URL}/magic-link/${token}`
}

/** Wartet auf die Login-Mail an diese Person und liefert ihren Link. E-Mails stehen nur im Log des Servers. */
export async function loginLinkFromMail(person: Person): Promise<string> {
  let link: string | undefined
  await expect.poll(() => {
    const mails = existsSync(SERVER_LOG) ? readFileSync(SERVER_LOG, 'utf8').split('=== Lokale E-Mail') : []
    const mail = mails.findLast(text => text.includes(`<${PEOPLE[person].email}>`))
    link = mail?.match(/https?:\/\/\S+\/magic-link\/[\w-]+(\?[^\s\])>]*)?/)?.[0]
    return link
  }, { message: `Login-Mail an ${person}` }).toBeTruthy()
  return link!
}

/** Bild der ganzen Seite nach `.browser/shots/<name>.png`, mit `fullPage: false` nur der sichtbare Teil. */
export async function shoot(page: Page, name: string, options: { fullPage?: boolean } = {}) {
  await page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true, animations: 'disabled', ...options })
}

/**
 * Dieselbe Ansicht in 360 px und Desktop, je hell und dunkel: `<name>-360-dunkel.png` usw.
 * `prepare` bringt die Seite in den gewünschten Zustand. Es läuft viermal, ändert also besser keine Daten.
 */
export async function shootAll(
  openAs: Harness['openAs'], visitor: Visitor, name: string, prepare: (page: Page) => Promise<unknown>, options: { fullPage?: boolean } = {},
) {
  for (const [size, { width, height }] of [['360', PHONE], ['desktop', DESKTOP]] as const) {
    for (const [mode, colorScheme] of [['dunkel', 'dark'], ['hell', 'light']] as const) {
      const page = await openAs(visitor, { width, height, colorScheme })
      await prepare(page)
      await shoot(page, `${name}-${size}-${mode}`, options)
      await page.context().close()
    }
  }
}
