let focusField: (() => void) | null = null

/** Meldet das Login-Feld der Startseite an, solange es dort steht. */
export function useLoginField(focus: () => void) {
  onMounted(() => {
    focusField = focus
  })
  onBeforeUnmount(() => {
    if (focusField === focus) focusField = null
  })
}

/**
 * Für den Klick auf einen Link zum Login (`useLoginLink`): Steht das Feld schon auf der Seite, geht
 * es nach oben und direkt hinein. Sonst führt der Link wie gewohnt zur Startseite.
 */
export function showLoginField(event: MouseEvent) {
  if (!focusField) return
  event.preventDefault()
  window.scrollTo(0, 0)
  // Noch im Klick, sonst öffnet iOS die Tastatur nicht.
  focusField()
}
