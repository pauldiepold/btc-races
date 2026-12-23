import { describe, expect, it } from 'vitest'
import { compactQuery, firstQueryValue, readQueryName, writeQueryName } from '~~/shared/utils/filter-query'

const COLORS = { rot: 'red', gruen: 'green' } as const

describe('filter values in the address', () => {
  it('reads a known name as its value', () => {
    expect(readQueryName(COLORS, 'gruen')).toBe('green')
  })

  it.each([['blau'], [''], [null], [undefined], ['toString'], [[]]])('drops the unknown name %o', (name) => {
    expect(readQueryName(COLORS, name)).toBeNull()
  })

  it('takes the first of several values', () => {
    expect(readQueryName(COLORS, ['rot', 'gruen'])).toBe('red')
    expect(firstQueryValue(['park', 'lauf'])).toBe('park')
  })

  it('writes a value back as its name', () => {
    expect(writeQueryName(COLORS, 'red')).toBe('rot')
    expect(writeQueryName(COLORS, null)).toBeUndefined()
  })

  it('keeps only what is set', () => {
    expect(compactQuery({ farbe: 'rot', suche: '', art: undefined, code: null })).toEqual({ farbe: 'rot' })
  })
})
