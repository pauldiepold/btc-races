import * as z from 'zod'

const emailSchema = z.email()

/** Vollständige Adresse, dieselbe Regel wie in `POST /api/auth/login`. */
export function isCompleteEmail(value: string): boolean {
  return emailSchema.safeParse(value.trim()).success
}

/**
 * Zeile zum E-Mail-Feld. `null`: Dort steht jetzt nur der Button.
 * `checked`: Seit der letzten Eingabe abgeschickt oder das Feld verlassen.
 */
export function loginFieldMessage(
  { email, checked, serverError }: { email: string, checked: boolean, serverError: string | null },
): { text: string, error: boolean } | null {
  if (serverError) return { text: serverError, error: true }
  if (isCompleteEmail(email)) return null
  if (checked && email.trim()) return { text: 'Die Adresse ist noch nicht vollständig', error: true }
  return { text: 'Die Adresse, die beim BTC hinterlegt ist', error: false }
}

/** Stand der Cloudflare-Prüfung. `challenge`: Sie braucht einen Tipp. */
export type BotCheck = 'pending' | 'challenge' | 'ready' | 'error'

/** Der Button wartet nach dem Tipp auf die Prüfung, nicht davor. */
export function loginButton(
  { botCheck, submitted }: { botCheck: BotCheck, submitted: boolean },
): { label: string, loading: boolean, disabled: boolean } {
  if (botCheck === 'challenge') return { label: 'Bestätige unten, dass du ein Mensch bist', loading: false, disabled: true }
  if (botCheck === 'error') return { label: 'Bot-Check fehlgeschlagen. Neu laden.', loading: false, disabled: true }
  if (!submitted) return { label: 'Login-Link schicken', loading: false, disabled: false }
  return { label: botCheck === 'ready' ? 'Link wird geschickt …' : 'Bots werden disqualifiziert …', loading: true, disabled: false }
}
