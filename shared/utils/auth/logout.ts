import { withTimeout } from '../with-timeout'

/** So lange darf das Abmelden von Push das Ausloggen aufhalten. */
const PUSH_TIMEOUT_MS = 3_000

export interface LogoutSteps {
  /** Braucht die Sitzung noch. Scheitert oder hängt es, geht das Ausloggen weiter. */
  endPush: () => Promise<unknown>
  /** Zuletzt gefragt, bevor die Sitzung endet. Danach gibt es kein Zurück. */
  isCancelled: () => boolean
  endSession: () => Promise<unknown>
  /** Was das Mitglied auf dem Gerät hat: Entwürfe, zuletzt benutzte Emojis. */
  clearMemberData: () => void
  reload: () => void
}

/**
 * `false`, wenn abgebrochen wurde; Push kann dann schon aus sein. Wirft, wenn die Sitzung nicht
 * beendet wurde. In beiden Fällen bleiben Entwürfe und Seite, wie sie sind.
 */
export async function runLogout({ endPush, isCancelled, endSession, clearMemberData, reload }: LogoutSteps): Promise<boolean> {
  try {
    await withTimeout(endPush(), PUSH_TIMEOUT_MS, 'push unsubscribe')
  }
  catch (err) {
    console.error('[logout] Push nicht abgemeldet', err)
  }
  if (isCancelled()) return false
  await endSession()
  clearMemberData()
  reload()
  return true
}
