import { createLongPress } from '~~/shared/utils/long-press'

/**
 * Langes Drücken mit Finger oder Stift, die Maus zählt nicht. Beide Handler ans Element binden,
 * dazu `select-none [-webkit-touch-callout:none]`.
 *
 * Solange die Geste läuft, hält das Dokument Kontextmenü, Textauswahl und den Klick nach dem
 * Loslassen auf. Nicht nur das Element: Unter dem Finger kann dann schon ein Sheet liegen.
 */
export function useLongPress(onLongPress: (el: HTMLElement) => void) {
  let listeners: AbortController | null = null
  const press = createLongPress<HTMLElement>({
    onLongPress,
    onEnd: () => {
      listeners?.abort()
      listeners = null
    },
  })
  onScopeDispose(press.stop)

  function onPointerdown(event: PointerEvent) {
    if (event.pointerType === 'mouse' || !event.isPrimary) return
    press.start(event.currentTarget as HTMLElement, { x: event.clientX, y: event.clientY })

    listeners = new AbortController()
    const on = { capture: true, signal: listeners.signal }
    document.addEventListener('pointermove', (e) => {
      if (e.pointerId === event.pointerId) press.move({ x: e.clientX, y: e.clientY })
    }, on)
    document.addEventListener('pointerup', (e) => {
      if (e.pointerId === event.pointerId) press.release()
    }, on)
    document.addEventListener('pointercancel', (e) => {
      if (e.pointerId === event.pointerId) press.cancel()
    }, on)
    // Zweiter Finger oder schon der nächste Tipp.
    document.addEventListener('pointerdown', press.stop, on)
    document.addEventListener('contextmenu', (e) => {
      e.preventDefault()
      press.systemMenu()
    }, on)
    document.addEventListener('selectstart', e => e.preventDefault(), on)
    document.addEventListener('click', (e) => {
      if (!press.fired()) return
      e.preventDefault()
      e.stopPropagation()
    }, on)
  }

  /** Verhindert den Klick schon im Browser. Muss am Element hängen: Safari beachtet Listener nicht, die erst während der Berührung dazukommen. */
  function onTouchend(event: TouchEvent) {
    if (press.fired() && event.cancelable) event.preventDefault()
  }

  return { onPointerdown, onTouchend }
}
