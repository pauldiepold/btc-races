import { describe, expect, it } from 'vitest'
import { personName } from '~~/shared/utils/member/person-name'

describe('personName', () => {
  it.each([
    ['Clara', 'Neuhaus', 'Clara Neuhaus'],
    ['Clara', null, 'Clara'],
    [null, 'Neuhaus', 'Neuhaus'],
    [null, null, 'Unbekannt'],
  ])('joins what is known: %s, %s', (firstName, lastName, expected) => {
    expect(personName({ firstName, lastName })).toBe(expected)
  })
})
