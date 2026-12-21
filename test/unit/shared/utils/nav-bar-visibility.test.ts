import { describe, expect, it } from 'vitest'
import { initialNavBarState, nextNavBarVisibility, type NavBarState } from '~~/shared/utils/nav-bar-visibility'

const hidden = (lastY: number): NavBarState => ({ visible: false, lastY, inputFocused: false })
const shown = (lastY: number): NavBarState => ({ visible: true, lastY, inputFocused: false })

describe('nextNavBarVisibility', () => {
  it('startet sichtbar', () => {
    expect(initialNavBarState.visible).toBe(true)
  })

  it('blendet erst ab 10 px Runterscrollen aus', () => {
    const s1 = nextNavBarVisibility(shown(100), { type: 'scroll', y: 105 })
    expect(s1.visible).toBe(true)
    const s2 = nextNavBarVisibility(shown(100), { type: 'scroll', y: 111 })
    expect(s2.visible).toBe(false)
    expect(s2.lastY).toBe(111)
  })

  it('kleine Schritte summieren sich nicht zu einem Ausblenden', () => {
    let s = shown(100)
    s = nextNavBarVisibility(s, { type: 'scroll', y: 105 })
    expect(s.lastY).toBe(100)
    s = nextNavBarVisibility(s, { type: 'scroll', y: 111 })
    expect(s.visible).toBe(false)
  })

  it('blendet beim Hochscrollen sofort ein', () => {
    const s = nextNavBarVisibility(hidden(300), { type: 'scroll', y: 299 })
    expect(s.visible).toBe(true)
    expect(s.lastY).toBe(299)
  })

  it('bleibt beim Weiterscrollen nach unten ausgeblendet', () => {
    expect(nextNavBarVisibility(hidden(300), { type: 'scroll', y: 400 }).visible).toBe(false)
  })

  it('ist am Seitenanfang immer sichtbar', () => {
    expect(nextNavBarVisibility(hidden(50), { type: 'scroll', y: 0 }).visible).toBe(true)
    expect(nextNavBarVisibility(hidden(50), { type: 'scroll', y: -20 }).visible).toBe(true)
  })

  it('blendet bei Routenwechsel ein und setzt Scroll-Position zurück', () => {
    const s = nextNavBarVisibility(hidden(500), { type: 'route-change' })
    expect(s).toEqual({ visible: true, lastY: 0, inputFocused: false })
  })

  it('blendet bei Fokus auf Eingabefeld aus', () => {
    const s = nextNavBarVisibility(shown(0), { type: 'focus-in' })
    expect(s.visible).toBe(false)
    expect(s.inputFocused).toBe(true)
  })

  it('Fokus hat Vorrang vor Scroll (auch Hochscrollen und Seitenanfang)', () => {
    const f = nextNavBarVisibility(shown(300), { type: 'focus-in' })
    expect(nextNavBarVisibility(f, { type: 'scroll', y: 200 }).visible).toBe(false)
    expect(nextNavBarVisibility(f, { type: 'scroll', y: 0 }).visible).toBe(false)
  })

  it('Fokus hat Vorrang vor Routenwechsel', () => {
    const f = nextNavBarVisibility(shown(300), { type: 'focus-in' })
    expect(nextNavBarVisibility(f, { type: 'route-change' }).visible).toBe(false)
  })

  it('blendet nach Fokus-Verlassen wieder ein', () => {
    const f = nextNavBarVisibility(shown(300), { type: 'focus-in' })
    const s = nextNavBarVisibility(f, { type: 'focus-out' })
    expect(s.visible).toBe(true)
    expect(s.inputFocused).toBe(false)
  })
})
