import { describe, expect, it } from 'vitest'
import type { EventLadvData } from '../../../../../shared/types/ladv'
import { detectLadvDiff, ladvAttachmentHref, parseLadvLink, timestampToTime, toEventLadvData } from '../../../../../shared/utils/ladv/ladv'

const JUNE_15_2024_BERLIN_MS = new Date('2024-06-15T00:00:00+02:00').getTime()
const AUG_01_2024_BERLIN_MS = new Date('2024-08-01T00:00:00+02:00').getTime()

// Timestamp mit echter Uhrzeit (10:30 Berliner Zeit)
const JUNE_15_2024_10_30_BERLIN_MS = new Date('2024-06-15T10:30:00+02:00').getTime()

describe('timestampToTime', () => {
  it('returns null when LADV time is midnight Berlin (00:00)', () => {
    expect(timestampToTime(JUNE_15_2024_BERLIN_MS)).toBeNull()
  })

  it('extracts HH:MM from a real LADV timestamp in Berlin timezone', () => {
    expect(timestampToTime(JUNE_15_2024_10_30_BERLIN_MS)).toBe('10:30')
  })

  it('returns null for UTC midnight that maps to 01:00 Berlin (CET, winter)', () => {
    // 2024-01-15T00:00:00Z = 01:00 Berlin (UTC+1) → nicht 00:00, also nicht null
    const jan15UtcMidnight = new Date('2024-01-15T00:00:00Z').getTime()
    expect(timestampToTime(jan15UtcMidnight)).toBe('01:00')
  })
})

describe('parseLadvLink', () => {
  it.each([
    'https://ladv.de/ausschreibung/detail/42008/Abendsportfest-Berlin-Zehlendorf.htm',
    'https://www.ladv.de/ausschreibung/detail/42008/Abendsportfest.htm',
    'http://ladv.de/ausschreibung/detail/42008/',
    'ladv.de/ausschreibung/detail/42008',
    'www.ladv.de/ausschreibung/detail/42008?druck=1',
    'https://ladv.de/ausschreibung/detail/42008#wettbewerbe',
    '  https://LADV.de/ausschreibung/detail/42008  ',
  ])('reads the number from %s', (link) => {
    expect(parseLadvLink(link)).toBe(42008)
  })

  it.each([
    '',
    'nicht-eine-url',
    '42008',
    'https://ladv.de/kalender',
    'https://ladv.de/ausschreibung/detail/',
    'https://ladv.de/ausschreibung/detail/42008abc',
    'https://example.org/ausschreibung/detail/42008/',
    'https://ladv.de.example.org/ausschreibung/detail/42008/',
    'https://meine-ladv.de/ausschreibung/detail/42008/',
    'https://example.org/?u=https://ladv.de/ausschreibung/detail/42008/',
    'ftp://ladv.de/ausschreibung/detail/42008/',
  ])('rejects %s', (link) => {
    expect(parseLadvLink(link)).toBeNull()
  })
})

const BASE_LADV: EventLadvData = {
  raceType: 'track',
  id: 42008,
  name: 'Abendsportfest Zehlendorf',
  sportstaette: 'Stadion Zehlendorf',
  meldAdresse: '',
  meldEmail: '',
  veranstalter: 'BTC Berlin',
  ausrichter: 'BTC Berlin',
  beschreibung: '',
  datum: JUNE_15_2024_BERLIN_MS,
  datumText: '15.06.2024',
  meldDatum: AUG_01_2024_BERLIN_MS,
  meldDatumText: '01.08.2024',
  abgesagt: false,
  url: 'https://ladv.de/ausschreibung/detail/42008/Abendsportfest-Berlin-Zehlendorf.htm',
  tags: '',
  kategorien: ['bahn'],
  ort: { id: 1, name: 'Berlin', lv: 'BLV', land: 'DE', lng: 13.4, lat: 52.5 },
  veranstaltungen: [],
  lvs: '',
  landesverband: [],
  links: [],
  attachements: [],
  wettbewerbe: [],
}

const BASE_EVENT = {
  name: 'Abendsportfest Zehlendorf',
  date: '2024-06-15',
  endDate: null as string | null,
  startTime: null as string | null,
  location: 'Berlin · Stadion Zehlendorf',
  registrationDeadline: '2024-08-01',
  raceType: 'track' as const,
}

describe('detectLadvDiff', () => {
  it('returns empty object when all fields match', () => {
    expect(detectLadvDiff(BASE_EVENT, BASE_LADV)).toEqual({})
  })

  it('detects name difference', () => {
    const event = { ...BASE_EVENT, name: 'Anderer Name' }
    const diff = detectLadvDiff(event, BASE_LADV)
    expect(diff.name).toBe('Abendsportfest Zehlendorf')
    expect(Object.keys(diff)).toHaveLength(1)
  })

  it('detects location difference', () => {
    const event = { ...BASE_EVENT, location: 'Hamburg' }
    const diff = detectLadvDiff(event, BASE_LADV)
    expect(diff.location).toBe('Berlin · Stadion Zehlendorf')
  })

  it('falls back to ort.name when sportstaette is empty', () => {
    const event = { ...BASE_EVENT, location: 'irgendwas' }
    const ladv = { ...BASE_LADV, sportstaette: '' }
    expect(detectLadvDiff(event, ladv).location).toBe('Berlin')
  })

  it('detects date difference', () => {
    const event = { ...BASE_EVENT, date: '2024-06-16' }
    const diff = detectLadvDiff(event, BASE_LADV)
    expect(diff.date).toBe('2024-06-15')
  })

  it('detects startTime difference, also when the event has none', () => {
    const ladv = { ...BASE_LADV, datum: JUNE_15_2024_10_30_BERLIN_MS }
    expect(detectLadvDiff({ ...BASE_EVENT, startTime: '10:30' }, ladv)).toEqual({})
    expect(detectLadvDiff({ ...BASE_EVENT, startTime: '11:00' }, ladv)).toEqual({ startTime: '10:30' })
    expect(detectLadvDiff({ ...BASE_EVENT, startTime: null }, ladv)).toEqual({ startTime: '10:30' })
  })

  it('does not count a missing LADV time as a difference', () => {
    expect(detectLadvDiff({ ...BASE_EVENT, startTime: '11:00' }, BASE_LADV)).toEqual({})
  })

  it('ignores a time in LADV for a multi-day event', () => {
    const ladv = { ...BASE_LADV, datum: JUNE_15_2024_10_30_BERLIN_MS }
    expect(detectLadvDiff({ ...BASE_EVENT, endDate: '2024-06-16' }, ladv)).toEqual({})
  })

  it('detects registrationDeadline difference', () => {
    const event = { ...BASE_EVENT, registrationDeadline: '2024-07-01' }
    const diff = detectLadvDiff(event, BASE_LADV)
    expect(diff.registrationDeadline).toBe('2024-08-01')
  })

  it('detects raceType difference when stored is road but LADV says track', () => {
    const event = { ...BASE_EVENT, raceType: 'road' as const }
    const diff = detectLadvDiff(event, BASE_LADV)
    expect(diff.raceType).toBe('track')
  })

  it('detects no raceType diff when both match road', () => {
    const event = { ...BASE_EVENT, raceType: 'road' as const }
    const ladv = { ...BASE_LADV, raceType: 'road' as const }
    expect(detectLadvDiff(event, ladv).raceType).toBeUndefined()
  })

  it('derives the LADV raceType from all disciplines, also those the event page does not show', () => {
    const announcement = (...codes: string[]) => toEventLadvData({
      ...BASE_LADV,
      kategorien: ['aktive'],
      wettbewerbe: codes.map(code => ({ disziplin: code, klasse: 'M', disziplinNew: code, klasseNew: 'M' })),
    })
    expect(detectLadvDiff(BASE_EVENT, announcement('L5K0'))).toEqual({})
    expect(detectLadvDiff(BASE_EVENT, announcement('THOC', 'TKUG_6000'))).toEqual({})
    expect(detectLadvDiff(BASE_EVENT, announcement('L800', 'GS5'))).toEqual({ raceType: 'road' })
  })

  it('ignores white space around name and location', () => {
    const ladv = { ...BASE_LADV, name: 'Abendsportfest Zehlendorf ', sportstaette: 'Stadion Zehlendorf ' }
    expect(detectLadvDiff(BASE_EVENT, ladv)).toEqual({})
  })

  it('handles null date in event as diff against LADV date', () => {
    const event = { ...BASE_EVENT, date: null }
    const diff = detectLadvDiff(event, BASE_LADV)
    expect(diff.date).toBe('2024-06-15')
  })

  it('handles null location in event as diff against LADV location', () => {
    const event = { ...BASE_EVENT, location: null }
    const diff = detectLadvDiff(event, BASE_LADV)
    expect(diff.location).toBe('Berlin · Stadion Zehlendorf')
  })

  it('detects multiple diffs simultaneously', () => {
    const event = { ...BASE_EVENT, name: 'Falsch', location: 'Falsch' }
    const diff = detectLadvDiff(event, BASE_LADV)
    expect(Object.keys(diff)).toHaveLength(2)
    expect(diff.name).toBe('Abendsportfest Zehlendorf')
    expect(diff.location).toBe('Berlin · Stadion Zehlendorf')
  })
})

describe('ladvAttachmentHref', () => {
  it('asks LADV for the file itself, keeping other parameters', () => {
    expect(ladvAttachmentHref('https://ladv.de/anhang/12')).toBe('https://ladv.de/anhang/12?file=true')
    expect(ladvAttachmentHref('https://ladv.de/anhang?id=12')).toBe('https://ladv.de/anhang?id=12&file=true')
    expect(ladvAttachmentHref('https://ladv.de/anhang/12?file=false')).toBe('https://ladv.de/anhang/12?file=true')
  })

  it('also works for addresses without a host', () => {
    expect(ladvAttachmentHref('/anhang/12')).toBe('/anhang/12?file=true')
    expect(ladvAttachmentHref('/anhang?id=12')).toBe('/anhang?id=12&file=true')
  })
})

describe('toEventLadvData', () => {
  it('keeps only running disciplines', () => {
    const wettbewerbe = ['L800', 'THOC', 'S5K'].map(code => ({ disziplin: code, klasse: 'M', disziplinNew: code, klasseNew: 'M' }))
    expect(toEventLadvData({ ...BASE_LADV, wettbewerbe }).wettbewerbe.map(w => w.disziplinNew)).toEqual(['L800', 'S5K'])
  })
})
