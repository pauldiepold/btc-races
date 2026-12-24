/** Kürzer als die 500 ms, nach denen iOS und Android selbst reagieren (Kontextmenü, Textauswahl). */
const DELAY = 450
/** So weit darf der Finger wandern, in Pixeln. Mehr ist Scrollen. */
const TOLERANCE = 10
/** So lange nach dem Loslassen kann der Browser noch einen Klick nachreichen. */
const CLICK_GRACE = 350

type Point = { x: number, y: number }

/**
 * Erkennt langes Drücken. Kennt kein DOM, die Anbindung steht in `useLongPress`.
 * `onLongPress` kommt noch, während der Finger liegt.
 */
export function createLongPress<T>(options: {
  onLongPress: (target: T) => void
  /** Die Geste ist vorbei, auch der Klick danach. */
  onEnd: () => void
}) {
  let state: 'idle' | 'pressing' | 'fired' = 'idle'
  let pressed: { target: T, at: Point } | null = null
  let timer: ReturnType<typeof setTimeout> | undefined

  function stop() {
    clearTimeout(timer)
    if (state === 'idle') return
    state = 'idle'
    pressed = null
    options.onEnd()
  }

  function fire() {
    if (state !== 'pressing' || !pressed) return
    clearTimeout(timer)
    state = 'fired'
    options.onLongPress(pressed.target)
  }

  function release() {
    if (state !== 'fired') return stop()
    clearTimeout(timer)
    timer = setTimeout(stop, CLICK_GRACE)
  }

  return {
    start(target: T, at: Point) {
      stop()
      state = 'pressing'
      pressed = { target, at }
      timer = setTimeout(fire, DELAY)
    },
    move({ x, y }: Point) {
      if (state === 'pressing' && pressed && Math.hypot(x - pressed.at.x, y - pressed.at.y) > TOLERANCE) stop()
    },
    release,
    /** Der Browser übernimmt die Geste, etwa zum Scrollen. */
    cancel: release,
    /** Das System hat selbst langes Drücken erkannt. */
    systemMenu: fire,
    /** Es war langes Drücken: Ein Klick zählt jetzt nicht. */
    fired: () => state === 'fired',
    stop,
  }
}
