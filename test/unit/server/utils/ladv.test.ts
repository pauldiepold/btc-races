import { describe, expect, it } from 'vitest'
import type { LadvAusschreibung } from '../../../../shared/types/ladv'
import { normalizeLadvData } from '../../../../server/utils/ladv'

// Unix-Timestamp für 2024-06-15T00:00:00 Berliner Zeit (CEST = UTC+2)
const JUNE_15_2024_BERLIN_MS = new Date('2024-06-15T00:00:00+02:00').getTime()
const AUG_01_2024_BERLIN_MS = new Date('2024-08-01T00:00:00+02:00').getTime()
// Timestamp mit echter Uhrzeit (10:30 Berliner Zeit)
const JUNE_15_2024_10_30_BERLIN_MS = new Date('2024-06-15T10:30:00+02:00').getTime()

const BASE_RAW: LadvAusschreibung = {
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
  kategorien: [],
  ort: { id: 1, name: 'Berlin', lv: 'BLV', land: 'DE', lng: 13.4, lat: 52.5 },
  veranstaltungen: [],
  lvs: '',
  landesverband: [],
  links: [],
  attachements: [],
  wettbewerbe: [{ disziplin: '100m', klasse: 'M30', disziplinNew: '100m', klasseNew: 'M30' }],
}

describe('normalizeLadvData', () => {
  it('maps name from raw', () => {
    expect(normalizeLadvData(BASE_RAW).name).toBe('Abendsportfest Zehlendorf')
  })

  it('converts datum timestamp to YYYY-MM-DD in Berlin timezone', () => {
    expect(normalizeLadvData(BASE_RAW).date).toBe('2024-06-15')
  })

  it('converts meldDatum timestamp to YYYY-MM-DD in Berlin timezone', () => {
    expect(normalizeLadvData(BASE_RAW).registration_deadline).toBe('2024-08-01')
  })

  it('combines sportstaette and ort.name as location', () => {
    expect(normalizeLadvData(BASE_RAW).location).toBe('Berlin · Stadion Zehlendorf')
  })

  it('falls back to ort.name when sportstaette is empty', () => {
    const raw = { ...BASE_RAW, sportstaette: '' }
    expect(normalizeLadvData(raw).location).toBe('Berlin')
  })

  it('includes the raw ladv_data object', () => {
    expect(normalizeLadvData(BASE_RAW).ladv_data).toBe(BASE_RAW)
  })

  describe('race_type', () => {
    const raceType = (disciplines: string[], kategorien: string[] = []) => normalizeLadvData({
      ...BASE_RAW,
      kategorien,
      wettbewerbe: disciplines.map(code => ({ disziplin: code, klasse: 'M', disziplinNew: code, klasseNew: 'M' })),
    }).race_type

    it('is "track" for stadium disciplines, even without the category "bahn"', () => {
      expect(raceType(['L5K0', 'L10K'], ['aktive', 'jugend'])).toBe('track')
      expect(raceType(['L60', 'H60_0991', 'X4X2', 'THOC', 'TKUG_6000'], ['halle'])).toBe('track')
      expect(raceType(['GB5'])).toBe('track')
    })

    it('is "road" for road and cross-country disciplines', () => {
      expect(raceType(['SHAL'], ['strasse', 'volkslauf'])).toBe('road')
      expect(raceType(['SCR', 'SCRL'])).toBe('road')
      expect(raceType(['GS10'])).toBe('road')
      expect(raceType(['BS10K'])).toBe('road')
      expect(raceType(['XMARS'])).toBe('road')
    })

    it('is "road" as soon as one discipline is off the track, whatever the category says', () => {
      expect(raceType(['L800', 'S10K'], ['bahn'])).toBe('road')
    })

    it('falls back to the categories when there are no disciplines', () => {
      expect(raceType([], ['jugend', 'bahn'])).toBe('track')
      expect(raceType([], ['jugend', 'halle'])).toBe('track')
      expect(raceType([], ['strasse'])).toBe('road')
      expect(raceType([])).toBe('road')
    })
  })

  it('sets is_wrc to 1 when wrc is true', () => {
    const raw = { ...BASE_RAW, wrc: true }
    expect(normalizeLadvData(raw).is_wrc).toBe(1)
  })

  it('sets is_wrc to 0 when wrc is false', () => {
    const raw = { ...BASE_RAW, wrc: false }
    expect(normalizeLadvData(raw).is_wrc).toBe(0)
  })

  it('sets is_wrc to 0 when wrc is undefined', () => {
    const { wrc: _, ...rawWithoutWrc } = BASE_RAW
    expect(normalizeLadvData(rawWithoutWrc as LadvAusschreibung).is_wrc).toBe(0)
  })

  it('sets championship_type to null', () => {
    expect(normalizeLadvData(BASE_RAW).championship_type).toBeNull()
  })

  it('sets start_time to null when datum is midnight Berlin', () => {
    expect(normalizeLadvData(BASE_RAW).start_time).toBeNull()
  })

  it('extracts start_time when datum has a real time', () => {
    const raw = { ...BASE_RAW, datum: JUNE_15_2024_10_30_BERLIN_MS }
    expect(normalizeLadvData(raw).start_time).toBe('10:30')
  })
})
