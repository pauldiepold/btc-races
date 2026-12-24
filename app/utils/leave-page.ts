let leaving = false

/**
 * Direkt vor einer Navigation aufrufen, die nach oben führt, ohne im Verlauf zurückzugehen: Die
 * Seite gleitet dann hinaus statt die neue herein. Mit `router.back()` ist das nicht nötig.
 */
export function markLeavingPage() {
  leaving = true
  // Die Guards laufen noch vor dem nächsten Task. Kommt keine Navigation, gälte es sonst für die nächste.
  setTimeout(() => {
    leaving = false
  })
}

export const isLeavingPage = () => leaving
