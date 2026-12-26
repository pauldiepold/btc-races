import { describe, expect, it } from 'vitest'
import { isGoogleMapsLink, locationChanges, locationInput, locationKey, locationLine, locationLinkProblem, mapsTarget, matchingLocations } from '~~/shared/utils/location/locations'

const search = (query: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`

describe('locationKey', () => {
  it.each([
    ['Rathaus Reinickendorf ', 'rathaus reinickendorf'],
    ['  DOMINICUS Sportplatz', 'Dominicus sportplatz'],
    ['ÖSTLICHER Park', 'östlicher Park'],
  ])('treats “%s” and “%s” as the same place', (one, other) => {
    expect(locationKey(one)).toBe(locationKey(other))
  })

  it('tells different names apart', () => {
    expect(locationKey('Dominikus')).not.toBe(locationKey('Dominicus'))
  })

  it.each([null, undefined, '', '  '])('is empty without a place (%j)', (name) => {
    expect(locationKey(name)).toBe('')
  })
})

describe('mapsTarget', () => {
  const link = 'https://maps.app.goo.gl/abc'

  it('prefers the stored link, then the address, then the name', () => {
    expect(mapsTarget({ name: 'Treffpunkt', address: 'Weg 1, Berlin', mapsUrl: link })).toBe(link)
    expect(mapsTarget({ name: 'Treffpunkt', address: 'Weg 1, Berlin', mapsUrl: null })).toBe(search('Weg 1, Berlin'))
    expect(mapsTarget({ name: 'Straße des 17. Juni' })).toBe(search('Straße des 17. Juni'))
  })

  it.each([null, undefined, '', ' '])('has no target without a place (%j)', (name) => {
    expect(mapsTarget({ name })).toBeUndefined()
  })
})

describe('isGoogleMapsLink', () => {
  it.each([
    'https://maps.app.goo.gl/AbC123?g_st=ic',
    'https://goo.gl/maps/AbC123',
    'https://www.google.com/maps/place/Berlin/@52.5,13.4,17z',
    'https://google.de/maps?q=Berlin',
    'https://maps.google.com/?q=52.5,13.4',
  ])('accepts %s', (link) => {
    expect(isGoogleMapsLink(link)).toBe(true)
  })

  it.each([
    'http://maps.app.goo.gl/AbC123',
    'https://goo.gl/AbC123',
    'https://www.google.com/search?q=maps',
    'https://www.google.com/mapsevil',
    'https://www.google.com.example.org/maps',
    'https://maps.google.com@example.org/maps',
    'https://example.org/https://www.google.com/maps',
    'https://maps.apple.com/?q=Berlin',
    'javascript:alert(1)//maps.google.com',
    'maps.app.goo.gl/AbC123',
    'Sportplatz',
    '',
  ])('rejects %s', (link) => {
    expect(isGoogleMapsLink(link)).toBe(false)
  })
})

describe('locationLine', () => {
  it.each([
    ['Sportplatz', 'Weg 1, Berlin', 'Sportplatz, Weg 1, Berlin'],
    ['Sportplatz ', null, 'Sportplatz'],
    [null, null, null],
    [' ', null, null],
  ])('joins %j and %j', (name, address, line) => {
    expect(locationLine(name, address)).toBe(line)
  })
})

describe('matchingLocations', () => {
  const field = { name: 'Dominicus Sportplatz', address: 'Priesterweg 1' }
  const park = { name: 'Volkspark', address: null }

  it.each([
    ['', [field, park]],
    [' ', [field, park]],
    ['SPORT', [field]],
    ['priester', [field]],
    ['p', [field, park]],
    ['Mommsenstadion', []],
  ])('finds “%s” in name or address and keeps the order', (text, found) => {
    expect(matchingLocations([field, park], text)).toEqual(found)
  })
})

describe('location form', () => {
  it('trims everything, stores empty details as null and completes the link', () => {
    expect(locationInput({ name: ' Stadion ', address: ' ', mapsUrl: '' })).toEqual({ name: 'Stadion', address: null, mapsUrl: null })
    expect(locationInput({ name: 'Stadion', address: 'Weg 1 ', mapsUrl: ' maps.app.goo.gl/x' }))
      .toEqual({ name: 'Stadion', address: 'Weg 1', mapsUrl: 'https://maps.app.goo.gl/x' })
  })

  it('sends only what was changed', () => {
    const saved = { name: 'Stadion', address: null, mapsUrl: 'https://maps.app.goo.gl/x' }
    const shown = { name: 'Stadion', address: '', mapsUrl: 'https://maps.app.goo.gl/x' }

    expect(locationChanges(saved, { ...shown, name: 'Stadion ' })).toEqual({})
    expect(locationChanges(saved, { ...shown, address: 'Weg 1' })).toEqual({ address: 'Weg 1' })
    expect(locationChanges(saved, { ...shown, name: 'Arena', mapsUrl: '' })).toEqual({ name: 'Arena', mapsUrl: null })
  })

  it.each(['', '  ', 'https://maps.app.goo.gl/x', 'maps.app.goo.gl/x'])('has no complaint about the link “%s”', (link) => {
    expect(locationLinkProblem(link)).toBeNull()
  })

  it.each(['https://example.org', 'Sportplatz', 'http://maps.app.goo.gl/x'])('explains why “%s” does not work', (link) => {
    expect(locationLinkProblem(link)).toBe('Das ist kein Link von Google Maps.')
  })
})
