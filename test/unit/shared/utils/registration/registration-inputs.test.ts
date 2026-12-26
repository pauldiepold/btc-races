import { describe, expect, it } from 'vitest'
import { changedInputs, saveChangedInputs, type RegistrationInputs } from '~~/shared/utils/registration/registration-inputs'

const l800 = { discipline: 'L800', ageClass: 'M' }
const l1k5 = { discipline: 'L1K5', ageClass: 'M' }
const saved: RegistrationInputs = { disciplines: [l800, l1k5], notes: 'Suche Mitfahrgelegenheit' }

describe('changedInputs', () => {
  it('is empty when nothing really changed', () => {
    expect(changedInputs(saved, { disciplines: [l1k5, l800], notes: ' Suche Mitfahrgelegenheit ' })).toEqual({})
    expect(changedInputs({ disciplines: [l800], notes: '' }, { disciplines: [l800], notes: '  ' })).toEqual({})
  })

  it('contains only what changed', () => {
    expect(changedInputs(saved, { ...saved, disciplines: [l800] })).toEqual({ disciplines: [l800] })
    expect(changedInputs(saved, { ...saved, notes: 'Komme später ' })).toEqual({ notes: 'Komme später' })
  })

  it('clears the note with null', () => {
    expect(changedInputs(saved, { ...saved, notes: ' ' })).toEqual({ notes: null })
  })
})

describe('saveChangedInputs', () => {
  const edited: RegistrationInputs = { disciplines: [l800], notes: 'Komme später' }

  /** Server, der einzelne Teile ablehnen kann */
  function server(broken: ('disciplines' | 'notes')[] = []) {
    const received: string[] = []
    const answer = async (part: 'disciplines' | 'notes') => {
      received.push(part)
      if (broken.includes(part)) throw new Error(part)
    }
    return {
      received,
      send: { disciplines: () => answer('disciplines'), notes: () => answer('notes') },
    }
  }

  it('sends only what changed', async () => {
    const { received, send } = server()
    expect(await saveChangedInputs(saved, { ...saved, notes: 'Komme später' }, send)).toMatchObject({ errors: [] })
    expect(received).toEqual(['notes'])
  })

  it('sends nothing when nothing changed', async () => {
    const { received, send } = server()
    expect(await saveChangedInputs(saved, saved, send)).toEqual({ saved, errors: [] })
    expect(received).toEqual([])
  })

  it.each(['disciplines', 'notes'] as const)('still saves the other part when %s fail, and retries only the failed one', async (part) => {
    const first = server([part])
    const result = await saveChangedInputs(saved, edited, first.send)
    expect(first.received).toHaveLength(2)
    expect(result.errors).toEqual([new Error(part)])

    const second = server()
    expect(await saveChangedInputs(result.saved, edited, second.send)).toEqual({ saved: edited, errors: [] })
    expect(second.received).toEqual([part])
  })
})
