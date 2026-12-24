import { beforeEach, describe, expect, it } from 'vitest'
import { initialSheetHistory, isSamePagePop, nextSheetHistory, readSheetDepth, type SheetHistoryEvent } from '~~/shared/utils/sheet-history'

/**
 * Minimal browser: a list of history entries whose traversals finish later, like
 * the real thing. Tests assert on what the user sees: open sheets and entries.
 */
class FakeBrowser {
  entries: { page: string, depth: number }[] = [{ page: '/', depth: 0 }, { page: '/event', depth: 0 }]
  index = 1
  openSheets: string[] = []
  private pending: number[] = []
  private state = initialSheetHistory

  constructor() {
    this.load({})
  }

  private dispatch(event: SheetHistoryEvent) {
    const { state, effects } = nextSheetHistory(this.state, event)
    this.state = state
    for (const effect of effects) {
      if (effect.type === 'push') this.pushEntry({ page: this.current.page, depth: effect.depth })
      else if (effect.type === 'back') this.pending.push(-effect.steps)
      else if (effect.type === 'mark') this.current.depth = effect.depth
      else if (effect.type === 'dismiss') this.openSheets = this.openSheets.filter(id => !effect.ids.includes(id))
    }
  }

  private pushEntry(entry: { page: string, depth: number }) {
    this.entries = [...this.entries.slice(0, this.index + 1), entry]
    this.index++
  }

  get current() {
    return this.entries[this.index]!
  }

  open(id: string) {
    this.openSheets.push(id)
    this.dispatch({ type: 'open', id })
  }

  /** Closed by button, swipe, backdrop, Escape or by the caller. */
  close(id: string) {
    this.openSheets = this.openSheets.filter(other => other !== id)
    this.dispatch({ type: 'close', id })
  }

  private traverse(delta: number) {
    const from = this.current
    this.index += delta
    this.dispatch({ type: 'pop', depth: this.current.depth, samePage: from.page === this.current.page })
  }

  /** Lets all traversals that the app has requested finish. */
  settle() {
    while (this.pending.length) this.traverse(this.pending.shift()!)
  }

  pressBack() {
    this.traverse(-1)
  }

  pressForward() {
    this.traverse(1)
  }

  /** Long press on back/forward: jumps over several entries at once. */
  jump(delta: number) {
    this.traverse(delta)
  }

  /** The document starts anew on the current entry, no sheet is open. */
  reload() {
    this.load({})
  }

  load({ openAtLoad }: { openAtLoad?: string }) {
    this.openSheets = []
    this.pending = []
    this.state = initialSheetHistory
    if (openAtLoad) this.open(openAtLoad)
    this.dispatch({ type: 'start', depth: this.current.depth })
  }

  /** The browser never reports the requested traversal. */
  loseTraversal() {
    this.pending = []
    this.dispatch({ type: 'traversal-lost' })
  }

  startNavigation() {
    this.dispatch({ type: 'navigation-start' })
  }

  finishNavigation(page: string) {
    const leavesPage = page !== this.current.page
    this.pushEntry({ page, depth: 0 })
    this.dispatch({ type: 'navigation-end', leavesPage })
  }

  /** Same-page navigation that only swaps the URL (query), like `router.replace`. */
  finishReplace(page: string) {
    this.entries[this.index] = { page, depth: this.current.depth }
    this.dispatch({ type: 'navigation-end', leavesPage: false })
  }

  abortNavigation() {
    this.dispatch({ type: 'navigation-end', leavesPage: false })
  }
}

let browser: FakeBrowser
beforeEach(() => {
  browser = new FakeBrowser()
})

const EVENT_ONLY = [{ page: '/', depth: 0 }, { page: '/event', depth: 0 }]

describe('back button', () => {
  it('closes the open sheet and stays on the page', () => {
    browser.open('a')
    browser.pressBack()
    browser.settle()
    expect(browser.openSheets).toEqual([])
    expect(browser.current).toEqual({ page: '/event', depth: 0 })
  })

  it('leaves the page once the sheet is closed', () => {
    browser.open('a')
    browser.pressBack()
    browser.pressBack()
    expect(browser.current.page).toBe('/')
  })
})

describe('closing without the back button', () => {
  it('removes the entry, so back leaves the page right away', () => {
    browser.open('a')
    browser.close('a')
    browser.settle()
    expect(browser.current).toEqual({ page: '/event', depth: 0 })
    browser.pressBack()
    expect(browser.current.page).toBe('/')
  })

  it('reopening before the entry is gone keeps the sheet open with exactly one entry', () => {
    browser.open('a')
    browser.close('a')
    browser.open('a')
    browser.settle()
    expect(browser.openSheets).toEqual(['a'])
    expect(browser.entries).toEqual([...EVENT_ONLY, { page: '/event', depth: 1 }])
    browser.pressBack()
    expect(browser.openSheets).toEqual([])
  })

  it('swapping one sheet for another keeps exactly one entry', () => {
    browser.open('a')
    browser.close('a')
    browser.open('b')
    browser.settle()
    expect(browser.openSheets).toEqual(['b'])
    expect(browser.index).toBe(2)
    browser.pressBack()
    expect(browser.openSheets).toEqual([])
    expect(browser.current).toEqual({ page: '/event', depth: 0 })
  })

  it('reporting the same change twice has no effect', () => {
    browser.open('a')
    browser.open('a')
    browser.settle()
    expect(browser.index).toBe(2)
    browser.close('a')
    browser.close('a')
    browser.settle()
    expect(browser.index).toBe(1)
  })
})

describe('nested sheets', () => {
  it('back closes only the topmost sheet, one at a time', () => {
    browser.open('a')
    browser.open('b')
    browser.pressBack()
    expect(browser.openSheets).toEqual(['a'])
    browser.pressBack()
    expect(browser.openSheets).toEqual([])
    expect(browser.current).toEqual({ page: '/event', depth: 0 })
  })

  it('closing the lower sheet leaves the upper one open with one entry', () => {
    browser.open('a')
    browser.open('b')
    browser.close('a')
    browser.settle()
    expect(browser.openSheets).toEqual(['b'])
    expect(browser.current.depth).toBe(1)
    browser.pressBack()
    expect(browser.openSheets).toEqual([])
  })

  it('closing both at once removes both entries', () => {
    browser.open('a')
    browser.open('b')
    browser.close('a')
    browser.close('b')
    browser.settle()
    expect(browser.current).toEqual({ page: '/event', depth: 0 })
  })

  it('back while the upper sheet is still closing closes the lower one next', () => {
    browser.open('a')
    browser.open('b')
    browser.close('b')
    browser.settle()
    browser.pressBack()
    expect(browser.openSheets).toEqual([])
    expect(browser.current).toEqual({ page: '/event', depth: 0 })
  })
})

describe('page load', () => {
  it('a sheet that is open from the start gets its entry once the page is ready', () => {
    browser.load({ openAtLoad: 'a' })
    expect(browser.openSheets).toEqual(['a'])
    expect(browser.current.depth).toBe(1)
    browser.pressBack()
    expect(browser.openSheets).toEqual([])
    expect(browser.current).toEqual({ page: '/event', depth: 0 })
  })
})

describe('dead entries', () => {
  it('forward after closing bounces back to the page without reopening', () => {
    browser.open('a')
    browser.pressBack()
    browser.pressForward()
    browser.settle()
    expect(browser.openSheets).toEqual([])
    expect(browser.current).toEqual({ page: '/event', depth: 0 })
  })

  it('reloading with nested open sheets returns to the page entry', () => {
    browser.open('a')
    browser.open('b')
    browser.reload()
    browser.settle()
    expect(browser.current).toEqual({ page: '/event', depth: 0 })
    browser.pressBack()
    expect(browser.current.page).toBe('/')
  })

  it('a traversal the browser never reports turns the entry into the page entry', () => {
    browser.open('a')
    browser.close('a')
    browser.loseTraversal()
    expect(browser.current).toEqual({ page: '/event', depth: 0 })
    browser.open('b')
    expect(browser.current.depth).toBe(1)
    browser.pressBack()
    expect(browser.openSheets).toEqual([])
  })
})

describe('navigating with an open sheet', () => {
  it('back from the new page lands on the page, not on a leftover entry', () => {
    browser.open('a')
    browser.open('b')
    browser.startNavigation()
    browser.settle()
    browser.finishNavigation('/other')
    browser.settle()
    expect(browser.openSheets).toEqual([])
    expect(browser.entries).toEqual([...EVENT_ONLY, { page: '/other', depth: 0 }])
    browser.pressBack()
    expect(browser.current).toEqual({ page: '/event', depth: 0 })
  })

  it('works when the sheet is closed in the same moment', () => {
    browser.open('a')
    browser.close('a')
    browser.startNavigation()
    browser.settle()
    browser.finishNavigation('/other')
    browser.settle()
    expect(browser.entries).toEqual([...EVENT_ONLY, { page: '/other', depth: 0 }])
  })

  it('an aborted navigation keeps the sheet open and closable by back', () => {
    browser.open('a')
    browser.startNavigation()
    browser.settle()
    browser.abortNavigation()
    expect(browser.openSheets).toEqual(['a'])
    browser.pressBack()
    expect(browser.openSheets).toEqual([])
    expect(browser.current).toEqual({ page: '/event', depth: 0 })
  })

  it('changing only the query keeps the sheet open above the new URL', () => {
    browser.open('a')
    browser.startNavigation()
    browser.settle()
    browser.finishReplace('/event?filter=800')
    expect(browser.openSheets).toEqual(['a'])
    browser.pressBack()
    expect(browser.openSheets).toEqual([])
    expect(browser.current).toEqual({ page: '/event?filter=800', depth: 0 })
  })

  it('jumping past the page closes all sheets', () => {
    browser.open('a')
    browser.jump(-2)
    browser.settle()
    expect(browser.openSheets).toEqual([])
    expect(browser.current).toEqual({ page: '/', depth: 0 })
  })

  it('jumping forward onto a leftover sheet entry of another page falls back to that page', () => {
    browser.open('a')
    browser.pressBack()
    browser.pressBack()
    browser.jump(2)
    browser.settle()
    expect(browser.current).toEqual({ page: '/event', depth: 0 })
  })

  it('jumping to a leftover entry of another page does not keep a sheet of this page', () => {
    browser.open('a')
    browser.pressBack()
    browser.pressBack()
    browser.open('home')
    browser.settle()
    expect(browser.openSheets).toEqual(['home'])
    browser.entries.push({ page: '/event', depth: 1 })
    browser.jump(1)
    browser.settle()
    expect(browser.openSheets).toEqual([])
  })
})

describe('reading history entries', () => {
  it('entries without a marker belong to the page itself', () => {
    expect(readSheetDepth(null)).toBe(0)
    expect(readSheetDepth({ position: 3 })).toBe(0)
    expect(readSheetDepth({ position: 3, sheetDepth: 2 })).toBe(2)
  })

  const page = { position: 3, location: '/event' }

  it('moving between a page and its sheets stays on the page', () => {
    expect(isSamePagePop({ position: 3, current: '/event', sheetDepth: 0 }, page)).toBe(true)
    expect(isSamePagePop({ position: 3, current: '/event', sheetDepth: 1 }, page)).toBe(true)
  })

  it('other router entries are left to the router, even at the same URL', () => {
    expect(isSamePagePop({ position: 2, current: '/event' }, page)).toBe(false)
    expect(isSamePagePop({ position: 4, current: '/other' }, page)).toBe(false)
  })

  it('an entry without router state (anchor link) is left to the router', () => {
    expect(isSamePagePop(null, page)).toBe(false)
  })

  it('a page replaced by the router is a different page than its predecessor at the same position', () => {
    expect(isSamePagePop({ position: 3, current: '/old', sheetDepth: 0 }, page)).toBe(false)
  })

  it('a leftover sheet entry of a replaced page never triggers a navigation', () => {
    expect(isSamePagePop({ position: 3, current: '/old', sheetDepth: 1 }, page)).toBe(true)
  })
})
