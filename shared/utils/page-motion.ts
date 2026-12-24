import { isLoginPage } from './login-redirect'
import { pathSegments } from './path-segments'

/** Eine Unterseite gleitet herein (`in`) oder hinaus (`out`). `null`: harter Wechsel. */
export type PageMotion = 'in' | 'out' | null

export interface PageChange {
  from: string
  to: string
  /** Richtung im Verlauf. Fehlt bei Links und Weiterleitungen aus dem Code. */
  history?: 'back' | 'forward'
  /** Zurück ohne Verlauf: Der Zurück-Button führt zum übergeordneten Ziel. */
  leaving?: boolean
  redirected?: boolean
}

/** Startseiten der vier Tabs. Alles andere ist eine Unterseite, egal in welchem Tab. */
const MAIN_PAGES = ['/', '/beitraege', '/anmeldungen', '/profil']

const isMainPage = (path: string) => MAIN_PAGES.includes(`/${pathSegments(path).join('/')}`)

const isAroundLogin = (path: string) => isLoginPage(path) || pathSegments(path)[0] === 'anmeldung-bestaetigt'

export function pageMotion({ from, to, history, leaving = false, redirected = false }: PageChange): PageMotion {
  if (redirected || isAroundLogin(from) || isAroundLogin(to)) return null
  // Von einer Hauptseite führt Zurück nur auf eine Unterseite, wenn man sie über einen Tab verlassen hat.
  if (history === 'back' || leaving) return isMainPage(from) ? null : 'out'
  return isMainPage(to) ? null : 'in'
}
