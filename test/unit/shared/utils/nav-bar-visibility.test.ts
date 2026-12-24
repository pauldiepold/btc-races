import { describe, expect, it } from 'vitest'
import { initialNavBarState, nextNavBarVisibility, type NavBarEvent, type NavBarState } from '~~/shared/utils/nav-bar-visibility'

const MAX_Y = 1000

/** Plays a sequence of raw scroll positions and returns the state after each of them. */
function scroll(state: NavBarState, ys: number[], maxY = MAX_Y): NavBarState[] {
  return ys.map(y => (state = nextNavBarVisibility(state, { type: 'scroll', y, maxY })))
}
const visibleAfter = (state: NavBarState, ys: number[], maxY = MAX_Y) =>
  scroll(state, ys, maxY).map(s => s.visible)

function dispatch(state: NavBarState, ...events: NavBarEvent[]) {
  return events.reduce(nextNavBarVisibility, state)
}

/** Reached the way a user does: load the page, then scroll. */
const shownAt = (y: number) => scroll(initialNavBarState, [y])[0]!
const hiddenAt = (y: number) => scroll(initialNavBarState, [y - 100, y])[1]!

describe('nextNavBarVisibility', () => {
  describe('scrolling down', () => {
    it('hides after more than 6 px', () => {
      expect(visibleAfter(shownAt(100), [106, 107])).toEqual([true, false])
    })

    it('adds up slow scrolling of a few px per event', () => {
      expect(visibleAfter(shownAt(100), [102, 104, 106, 108])).toEqual([true, true, true, false])
    })

    it('hides despite small jitter in between', () => {
      expect(visibleAfter(shownAt(100), [103, 102, 105, 104, 107])).toEqual([true, true, true, true, false])
    })

    it('stays visible until 24 px from the top', () => {
      expect(visibleAfter(shownAt(0), [10, 23, 24])).toEqual([true, true, false])
    })

    it('stays hidden while scrolling further down', () => {
      expect(visibleAfter(hiddenAt(300), [400, 401])).toEqual([false, false])
    })
  })

  describe('scrolling up', () => {
    it('returns after more than 6 px', () => {
      expect(visibleAfter(hiddenAt(300), [294, 293])).toEqual([false, true])
    })

    it('adds up slow scrolling, measured from the lowest point reached', () => {
      expect(visibleAfter(hiddenAt(300), [310, 308, 306, 304, 303])).toEqual([false, false, false, false, true])
    })

    it('always shows at the very top', () => {
      expect(visibleAfter(hiddenAt(120), [0])).toEqual([true])
      expect(visibleAfter(scroll(shownAt(18), [25])[0]!, [20, 0])).toEqual([false, true])
    })
  })

  describe('rubber banding', () => {
    it('ignores the bounce back from beyond the end of the page', () => {
      expect(visibleAfter(hiddenAt(980), [1000, 1040, 1060, 1030, 1000])).toEqual([false, false, false, false, false])
    })

    it('does not hide when only the overscroll exceeds the threshold', () => {
      expect(visibleAfter(shownAt(996), [1000, 1050, 1000])).toEqual([true, true, true])
    })

    it('counts scrolling up from the real end of the page', () => {
      expect(visibleAfter(hiddenAt(980), [1060, 1000, 994, 993])).toEqual([false, false, false, true])
    })

    it('ignores the bounce at the top of the page', () => {
      expect(visibleAfter(hiddenAt(200), [-60, -30, 0])).toEqual([true, true, true])
    })
  })

  describe('changing page height', () => {
    it('stays hidden when shrinking content moves the page up', () => {
      const [state] = scroll(hiddenAt(900), [400], 400)
      expect(state!.visible).toBe(false)
      expect(visibleAfter(state!, [394, 393], 400)).toEqual([false, true])
    })

    it('stays visible on pages that barely scroll', () => {
      expect(visibleAfter(shownAt(0), [10, 20, 50, 20, 0], 20)).toEqual([true, true, true, true, true])
    })

    it('stays visible when the page does not scroll at all', () => {
      expect(visibleAfter(shownAt(0), [40, 0], -50)).toEqual([true, true])
    })
  })

  describe('changing route', () => {
    it('shows again', () => {
      expect(dispatch(hiddenAt(500), { type: 'route-change' }).visible).toBe(true)
    })

    it('stays visible when the scroll position is restored on the way back', () => {
      const state = dispatch(hiddenAt(500), { type: 'route-change' })
      expect(visibleAfter(state, [800, 806, 807])).toEqual([true, true, false])
    })
  })

  describe('focused text input', () => {
    const focused = dispatch(shownAt(300), { type: 'focus-in' })

    it('hides, whatever else happens', () => {
      expect(focused.visible).toBe(false)
      expect(visibleAfter(focused, [200, 0])).toEqual([false, false])
      expect(dispatch(focused, { type: 'route-change' }).visible).toBe(false)
    })

    it('shows again after leaving the input and measures from the current position', () => {
      const state = dispatch(scroll(focused, [600])[0]!, { type: 'focus-out' })
      expect(state.visible).toBe(true)
      expect(visibleAfter(state, [606, 607])).toEqual([true, false])
    })
  })

  describe('keyboard focus inside the navigation', () => {
    const focused = dispatch(hiddenAt(300), { type: 'nav-focus-in' })

    it('shows it and keeps it visible while scrolling', () => {
      expect(focused.visible).toBe(true)
      expect(visibleAfter(focused, [400, 500])).toEqual([true, true])
    })

    it('hides on scrolling down again once the focus has left', () => {
      const state = dispatch(scroll(focused, [500])[0]!, { type: 'nav-focus-out' })
      expect(visibleAfter(state, [506, 507])).toEqual([true, false])
    })

    it('shows it when tabbing over from a text input', () => {
      const state = dispatch(shownAt(300), { type: 'focus-in' }, { type: 'focus-out' }, { type: 'nav-focus-in' })
      expect(state.visible).toBe(true)
    })
  })
})
