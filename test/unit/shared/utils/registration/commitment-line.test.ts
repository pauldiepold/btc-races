import { describe, expect, it } from 'vitest'
import { commitmentLine } from '~~/shared/utils/registration/commitment-line'

const ME = 0
let nextId = 1
const person = (firstName: string | null, userId = nextId++) => ({ userId, firstName, lastName: 'Beispiel' })
const me = person('Toni', ME)

/** Die Zeile, wie sie sich liest; Hervorgehobenes in Sternchen. */
const line = (...people: ReturnType<typeof person>[]) => {
  const { names, last, predicate } = commitmentLine(people, ME)
  return `*${names}*${last ? ` und *${last}*` : ''} ${predicate}`
}

describe('commitmentLine', () => {
  it('names everyone up to three people', () => {
    expect(line(person('Robin'))).toBe('*Robin* ist dabei')
    expect(line(person('Sascha'), person('Noa'))).toBe('*Sascha* und *Noa* sind dabei')
    expect(line(person('Sascha'), person('Noa'), person('Kim'))).toBe('*Sascha, Noa* und *Kim* sind dabei')
  })

  it('names two and counts the rest from four on', () => {
    expect(line(person('Sascha'), person('Noa'), person('Kim'), person('Robin')))
      .toBe('*Sascha, Noa* und *2 weitere* sind dabei')
    expect(line(person('Sascha'), person('Noa'), person('Kim'), person('Robin'), person('Alex')))
      .toBe('*Sascha, Noa* und *3 weitere* sind dabei')
  })

  it('addresses the member first as „Du“', () => {
    expect(line(me)).toBe('*Du* bist dabei')
    expect(line(person('Noa'), me)).toBe('*Du* und *Noa* seid dabei')
    expect(line(person('Noa'), person('Kim'), person('Robin'), me)).toBe('*Du, Noa* und *2 weitere* seid dabei')
  })

  it('copes with missing first names', () => {
    expect(line(person(null))).toBe('*Beispiel* ist dabei')
    expect(line({ ...person(null), lastName: null! })).toBe('*Unbekannt* ist dabei')
  })
})
