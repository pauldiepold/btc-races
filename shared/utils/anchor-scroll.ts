/**
 * Scroll-Rechnung, damit eine Blase beim geöffneten Bottom-Sheet nicht verdeckt
 * wird. Reine Funktion; die Komponente wendet das Ergebnis nur an.
 */

export type AnchorScrollInput = {
  anchorTop: number
  anchorBottom: number
  sheetHeight: number
  viewportHeight: number
  margin: number
  /** Unterkante der festen Leisten oben. */
  visibleTop: number
  scrollY: number
  scrollHeight: number
  /** Höhe eines bereits angehängten Platzhalters (in `scrollHeight` enthalten). */
  spacerHeight: number
}

export type AnchorScrollPlan = {
  /** Wie weit nach unten zu scrollen ist (0 = nichts tun). */
  delta: number
  /** Fehlende Seitenhöhe, die ein Platzhalter am Seitenende ergänzen muss. */
  missing: number
}

export function anchorScrollPlan(i: AnchorScrollInput): AnchorScrollPlan {
  const visibleBottom = i.viewportHeight - i.sheetHeight - i.margin
  // Nach oben nie weiter, als die Blase selbst noch sichtbar bleibt.
  const delta = Math.min(i.anchorBottom - visibleBottom, i.anchorTop - i.visibleTop - i.margin)
  if (delta <= 0) return { delta: 0, missing: 0 }
  const maxScroll = i.scrollHeight - i.spacerHeight - i.viewportHeight
  const missing = Math.max(0, i.scrollY + delta - maxScroll)
  return { delta, missing }
}
