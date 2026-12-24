/** Heller Ausschnitt in der Abdunklung hinter einem Sheet. Reine Rechnung in Bildschirmkoordinaten. */

export interface SpotlightPart { top: number, bottom: number, left: number, right: number }

export interface SpotlightBox { top: number, left: number, width: number, height: number }

/**
 * Kleinster Ausschnitt um alle Teile, samt Rand. Er endet an `area`: Feste Leisten, unter
 * denen der Inhalt liegt, bleiben abgedunkelt. `null`, wenn nichts zu sehen ist.
 */
export function spotlightBox(
  parts: SpotlightPart[],
  area: { top: number, bottom: number },
  padding: { x: number, y: number },
): SpotlightBox | null {
  const visible = parts.filter(p => p.right > p.left && p.bottom > p.top)
  if (!visible.length) return null
  const top = Math.max(area.top, Math.min(...visible.map(p => p.top)) - padding.y)
  const bottom = Math.min(area.bottom, Math.max(...visible.map(p => p.bottom)) + padding.y)
  if (bottom <= top) return null
  const left = Math.min(...visible.map(p => p.left)) - padding.x
  const right = Math.max(...visible.map(p => p.right)) + padding.x
  return { top, left, width: right - left, height: bottom - top }
}
