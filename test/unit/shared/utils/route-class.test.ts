import { describe, expect, it } from 'vitest'
import { classifyPath } from '~~/shared/utils/route-class'

describe('classifyPath', () => {
  it('Startseite', () => {
    expect(classifyPath('/')).toEqual({ kind: 'home' })
    expect(classifyPath('/?type=x#a')).toEqual({ kind: 'home' })
  })

  it('einzelnes nicht-reserviertes Segment = Event-Detail', () => {
    expect(classifyPath('/wrnk')).toEqual({ kind: 'event-detail' })
    expect(classifyPath('/wrnk/?a=1#kommentare')).toEqual({ kind: 'event-detail' })
  })

  it('reserviertes Segment mit Tiefe', () => {
    expect(classifyPath('/beitraege')).toEqual({ kind: 'reserved', segment: 'beitraege', depth: 1 })
    expect(classifyPath('/admin/sync')).toEqual({ kind: 'reserved', segment: 'admin', depth: 2 })
  })

  it('Kommentar-Seite eines Events', () => {
    expect(classifyPath('/wrnk/kommentare')).toEqual({ kind: 'event-comments' })
    expect(classifyPath('/wrnk/kommentare/?a=1#x')).toEqual({ kind: 'event-comments' })
  })

  it('„kommentare“ zählt nur direkt unter einem Event', () => {
    expect(classifyPath('/beitraege/kommentare')).toEqual({ kind: 'reserved', segment: 'beitraege', depth: 2 })
    expect(classifyPath('/wrnk/kommentare/7')).toEqual({ kind: 'unknown' })
  })

  it('mehrere nicht-reservierte Segmente → unknown', () => {
    expect(classifyPath('/wrnk/bearbeiten')).toEqual({ kind: 'unknown' })
  })
})
