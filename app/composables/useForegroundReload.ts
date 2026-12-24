import type { AsyncData } from '#app'
import type { FetchError } from 'ofetch'

/** Wer nur kurz die App wechselt, löst keine Anfrage aus. */
const MAX_AGE_MS = 5 * 60_000

/**
 * Was gerade zu sehen ist, lädt still neu, wenn die App nach vorn kommt: nach mindestens fünf
 * Minuten, nach einem Fehler sofort. Ein Fehler wird auch nachgeholt, sobald das Netz wieder da
 * ist. Ein Tipp auf eine Benachrichtigung zu dieser Seite lädt immer neu.
 *
 * `catchUp` (aus `createReload`) behält bei einem Fehler den alten Stand. Nicht für Formulare:
 * Dort sollen sich die Felder nicht ändern, während man kurz in einer anderen App ist.
 */
export function useForegroundReload(
  { data, status, error, refresh }: Pick<AsyncData<unknown, FetchError | undefined>, 'data' | 'status' | 'error' | 'refresh'>,
  catchUp: (maxAgeMs: number) => unknown,
) {
  function run(maxAgeMs: number) {
    if (data.value) return catchUp(maxAgeMs)
    // Noch nie geladen. Was der Server abgelehnt hat (gibt es nicht, darf man nicht), bleibt so.
    if (status.value === 'error' && (error.value?.statusCode ?? 500) >= 500) return refresh()
  }

  function onForeground() {
    if (!document.hidden) run(MAX_AGE_MS)
  }

  // Ist die Seite schon offen, holt der Service Worker nur die App nach vorn und meldet den Tipp.
  function onServiceWorkerMessage({ data: message }: MessageEvent) {
    if (message?.type === 'notification-opened') run(0)
  }

  onMounted(() => {
    window.addEventListener('online', onForeground)
    document.addEventListener('visibilitychange', onForeground)
    navigator.serviceWorker?.addEventListener('message', onServiceWorkerMessage)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('online', onForeground)
    document.removeEventListener('visibilitychange', onForeground)
    navigator.serviceWorker?.removeEventListener('message', onServiceWorkerMessage)
  })
}
