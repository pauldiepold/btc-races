import { describe, expect, it } from 'vitest'
import type { LadvPreview } from '../../../../shared/types/ladv'
import { ladvImportState, type LadvImportInput } from '../../../../shared/utils/ladv-import'

const NOW = new Date('2026-05-04T12:00:00+02:00')
const LINK = 'https://ladv.de/ausschreibung/detail/42008/Abendsportfest-Mitte.htm'

const preview: LadvPreview = {
  name: 'Abendsportfest Mitte',
  date: '2026-05-16',
  startTime: '17:30',
  location: 'Berlin · Stadion am Park',
  registrationDeadline: '2026-05-10',
  raceType: 'track',
  isWrc: false,
  isCancelled: false,
  existingEventId: null,
}

function state(input: Partial<LadvImportInput>) {
  return ladvImportState({ link: LINK, lookup: null, eventType: null, ...input }, NOW)
}
const loaded = (changes: Partial<LadvPreview> = {}) => ({ status: 'loaded' as const, preview: { ...preview, ...changes } })

describe('ladvImportState', () => {
  it('asks for a link while the field is empty', () => {
    expect(state({ link: '  ' })).toMatchObject({ label: 'Link fehlt', action: null, error: null, notifies: true })
  })

  it('explains what a valid link looks like', () => {
    expect(state({ link: 'https://ladv.de/kalender' })).toMatchObject({
      label: 'Link stimmt nicht',
      action: null,
      error: 'Das ist kein Link zu einer Ausschreibung. Er beginnt mit ladv.de/ausschreibung/detail/.',
      notifies: true,
    })
  })

  it('is loading as soon as the link is valid', () => {
    expect(state({})).toMatchObject({ label: 'Ausschreibung lädt …', action: null, error: null, notifies: true })
  })

  it('tells an unknown announcement from LADV being unreachable', () => {
    expect(state({ lookup: { status: 'not_found' } })).toMatchObject({
      label: 'Link stimmt nicht', action: null, error: 'Diese Ausschreibung gibt es in LADV nicht.', notifies: true,
    })
    expect(state({ lookup: { status: 'unreachable' } })).toMatchObject({
      label: 'Erneut versuchen', action: 'retry', error: 'LADV ist gerade nicht erreichbar.', notifies: false,
    })
  })

  it('needs a choice of how to register before it can create the competition', () => {
    expect(state({ lookup: loaded() })).toMatchObject({
      label: 'Meldeweg fehlt', action: null, asksEventType: true, notifies: true,
    })
    expect(state({ lookup: loaded(), eventType: 'ladv_external' })).toMatchObject({
      label: 'Wettkampf erstellen', action: 'create', asksEventType: true, notifies: true,
    })
  })

  it('leads to a competition that is already in the app, even if cancelled or past', () => {
    const lookup = loaded({ existingEventId: 'abc', isCancelled: true, date: '2026-05-03' })
    expect(state({ lookup, eventType: 'ladv' })).toMatchObject({
      label: 'Zum Wettkampf', action: 'open', asksEventType: false, notifies: false,
    })
  })

  it('locks a cancelled competition without asking further, also a past one', () => {
    expect(state({ lookup: loaded({ isCancelled: true, date: '2026-05-03' }), eventType: 'ladv' })).toMatchObject({
      label: 'In LADV abgesagt', action: null, asksEventType: false, notifies: false,
    })
  })

  it('locks a past competition, but not one taking place today', () => {
    expect(state({ lookup: loaded({ date: '2026-05-03' }) })).toMatchObject({
      label: 'Wettkampf ist vorbei', action: null, asksEventType: false, notifies: false,
    })
    expect(state({ lookup: loaded({ date: '2026-05-04' }) }).label).toBe('Meldeweg fehlt')
  })
})
