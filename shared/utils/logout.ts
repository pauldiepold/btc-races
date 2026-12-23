import { withTimeout } from './with-timeout'

/** So lange darf das Abmelden von Push das Ausloggen aufhalten. */
const PUSH_TIMEOUT_MS = 3_000

export interface LogoutSteps {
  /** Braucht die Sitzung noch. Scheitert oder hängt es, geht das Ausloggen weiter. */
  endPush: () => Promise<unknown>
  endSession: () => Promise<unknown>
  clearDrafts: () => void
  reload: () => void
}

/** Wirft, wenn die Sitzung nicht beendet wurde. Entwürfe und Seite bleiben dann, wie sie sind. */
export async function runLogout({ endPush, endSession, clearDrafts, reload }: LogoutSteps): Promise<void> {
  try {
    await withTimeout(endPush(), PUSH_TIMEOUT_MS, 'push unsubscribe')
  }
  catch (err) {
    console.error('[logout] Push nicht abgemeldet', err)
  }
  await endSession()
  clearDrafts()
  reload()
}
