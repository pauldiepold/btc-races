export interface VisibleArea {
  /** Abstand der sichtbaren Fläche zur Oberkante des Layout-Viewports. */
  top: number
  height: number
  /** Abstand zur Unterkante: So weit muss etwas unten Fixiertes hoch. */
  bottom: number
}

/** Kleinere Unterschiede stammen von ein- und ausfahrenden Browserleisten. */
const MIN_KEYBOARD_HEIGHT = 120

/**
 * Sichtbare Fläche über der Bildschirmtastatur, `null` ohne Tastatur. iOS und
 * Chrome auf Android verkleinern nur den visualViewport; unten Fixiertes liegt
 * sonst hinter der Tastatur.
 */
export function areaAboveKeyboard(viewport: {
  /** Höhe des Layout-Viewports (`window.innerHeight`). */
  layoutHeight: number
  height: number
  offsetTop: number
  scale?: number
}): VisibleArea | null {
  const { layoutHeight, height, offsetTop, scale = 1 } = viewport
  if (scale > 1.01 || layoutHeight - height < MIN_KEYBOARD_HEIGHT) return null
  return { top: offsetTop, height, bottom: Math.max(0, layoutHeight - offsetTop - height) }
}
