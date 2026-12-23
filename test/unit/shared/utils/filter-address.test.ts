import { beforeEach, describe, expect, it } from 'vitest'
import { initialFilterAddress, nextFilterAddress, type FilterAddressEvent, type FilterNavigationOutcome } from '~~/shared/utils/filter-address'

/**
 * Minimal page with a filter, an address and a router that finishes later. Tests assert on
 * what the user ends up with: the shown filter and the address of the list's history entry.
 */
class FakePage {
  filter = ''
  address = '/'
  delayRunning = false
  writes: string[] = []
  private write: { address: string, revision: number } | null = null
  private state = initialFilterAddress

  private toAddress = (filter: string) => filter ? `/?${filter}` : '/'

  private dispatch(event: FilterAddressEvent) {
    const { state, effects } = nextFilterAddress(this.state, event)
    this.state = state
    for (const effect of effects) {
      if (effect.type === 'start-delay') this.delayRunning = true
      else if (effect.type === 'stop-delay') this.delayRunning = false
      else if (effect.type === 'adopt') this.filter = this.address.slice(2)
      else if (effect.type === 'catch-up') this.address = this.toAddress(this.filter)
      else this.startWrite(effect.revision)
    }
  }

  private startWrite(revision: number) {
    const superseded = this.write
    this.write = { address: this.toAddress(this.filter), revision }
    this.writes.push(this.write.address)
    this.dispatch({ type: 'write-start', address: this.write.address })
    this.dispatch({ type: 'navigation-start', address: this.write.address })
    if (superseded) this.endWrite(superseded, 'superseded')
  }

  private endWrite({ address, revision }: { address: string, revision: number }, outcome: FilterNavigationOutcome) {
    this.dispatch({ type: 'navigation-end', address, outcome })
    this.dispatch({ type: 'write-end', address, revision, arrived: outcome === 'here' })
  }

  /** The router finishes writing the address. */
  settle() {
    const write = this.write
    if (!write) return
    this.write = null
    this.address = write.address
    this.endWrite(write, 'here')
  }

  choose(filter: string) {
    this.filter = filter
    this.dispatch({ type: 'change', typing: false })
  }

  type(search: string) {
    this.filter = search
    this.dispatch({ type: 'change', typing: true })
  }

  pause() {
    if (!this.delayRunning) return
    this.delayRunning = false
    this.dispatch({ type: 'delay-over' })
  }

  sheet(open: boolean) {
    this.dispatch({ type: 'sheet', open })
  }

  /** A link is tapped. It cancels a write that is still under way. */
  startNavigation(address: string) {
    const superseded = this.write
    this.write = null
    this.dispatch({ type: 'navigation-start', address })
    if (superseded) this.endWrite(superseded, 'superseded')
  }

  endNavigation(address: string, outcome: FilterNavigationOutcome) {
    if (outcome === 'elsewhere') this.dispatch({ type: 'leave' })
    if (outcome === 'here') this.address = address
    this.dispatch({ type: 'navigation-end', address, outcome })
  }
}

let page: FakePage
beforeEach(() => {
  page = new FakePage()
})

describe('address of the filtered event list', () => {
  it('follows a chosen filter at once', () => {
    page.choose('art=training')
    page.settle()
    expect(page.address).toBe('/?art=training')
  })

  it('waits for a pause while a search is typed', () => {
    page.type('suche=p')
    page.type('suche=park')
    expect(page.writes).toEqual([])
    page.pause()
    page.settle()
    expect(page.writes).toEqual(['/?suche=park'])
    expect(page.address).toBe('/?suche=park')
  })

  it('takes a typed search along when a filter is chosen before the pause', () => {
    page.type('suche=park')
    page.choose('art=social&suche=park')
    page.settle()
    expect(page.address).toBe('/?art=social&suche=park')
    expect(page.delayRunning).toBe(false)
  })

  it('ends with the last of two quick changes', () => {
    page.choose('art=training')
    page.choose('art=social')
    page.settle()
    expect(page.address).toBe('/?art=social')
    expect(page.filter).toBe('art=social')
  })

  it('stays unwritten when a letter overtakes the write', () => {
    page.choose('suche=pa')
    page.type('suche=park')
    page.settle()
    expect(page.filter).toBe('suche=park')
    page.pause()
    page.settle()
    expect(page.address).toBe('/?suche=park')
  })

  describe('with the filter sheet open', () => {
    it('is written once, after closing', () => {
      page.sheet(true)
      page.choose('untergrund=bahn')
      page.choose('untergrund=trail')
      expect(page.writes).toEqual([])
      page.sheet(false)
      page.settle()
      expect(page.writes).toEqual(['/?untergrund=trail'])
    })

    it('is left alone when nothing was changed', () => {
      page.sheet(true)
      page.sheet(false)
      expect(page.writes).toEqual([])
    })

    it('includes a search whose pause had not passed yet', () => {
      page.type('suche=park')
      page.sheet(true)
      expect(page.delayRunning).toBe(false)
      page.sheet(false)
      page.settle()
      expect(page.address).toBe('/?suche=park')
    })
  })

  describe('while another navigation is running', () => {
    it('is not written, that would cancel the navigation', () => {
      page.type('suche=park')
      page.startNavigation('/event')
      page.pause()
      expect(page.writes).toEqual([])
    })

    it('is caught up before the page is left', () => {
      page.type('suche=park')
      page.startNavigation('/event')
      page.endNavigation('/event', 'elsewhere')
      expect(page.address).toBe('/?suche=park')
      expect(page.writes).toEqual([])
    })

    it('is caught up as well when tapping an event cancelled the write', () => {
      page.choose('art=training')
      page.startNavigation('/event')
      page.endNavigation('/event', 'elsewhere')
      expect(page.address).toBe('/?art=training')
    })

    it('is not touched on leaving when it is already up to date', () => {
      page.choose('art=training')
      page.settle()
      page.address = 'untouched'
      page.startNavigation('/event')
      page.endNavigation('/event', 'elsewhere')
      expect(page.address).toBe('untouched')
    })

    it('is written after all when the navigation fails', () => {
      page.type('suche=park')
      page.startNavigation('/event')
      page.pause()
      page.endNavigation('/event', 'failed')
      page.settle()
      expect(page.address).toBe('/?suche=park')
    })

    it('keeps waiting when a newer navigation has taken over', () => {
      page.choose('art=training')
      page.startNavigation('/event')
      page.endNavigation('/event', 'superseded')
      expect(page.writes).toEqual(['/?art=training'])
    })
  })

  describe('changed from outside', () => {
    it('sets the filter', () => {
      page.choose('art=training')
      page.settle()
      page.startNavigation('/')
      page.endNavigation('/', 'here')
      expect(page.filter).toBe('')
    })

    it('wins over a search that was still waiting', () => {
      page.type('suche=park')
      page.startNavigation('/')
      page.endNavigation('/', 'here')
      expect(page.delayRunning).toBe(false)
      expect(page.filter).toBe('')
      expect(page.writes).toEqual([])
    })
  })
})
