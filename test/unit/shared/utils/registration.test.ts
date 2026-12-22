import { describe, expect, it } from 'vitest'
import { unregisterWarning } from '~~/shared/utils/registration'

const reported = [{ discipline: 'L800', ageClass: 'M' }]
const event = { type: 'ladv', registrationDeadline: '2026-05-10' } as const
const before = new Date('2026-05-10T20:00:00Z')
const after = new Date('2026-05-11T08:00:00Z')

const EXPIRED = 'Die Meldefrist ist abgelaufen. Du kannst dich danach nicht wieder anmelden.'
const REPORTED = 'Du bist schon bei LADV gemeldet. Die Coaches werden informiert.'

describe('unregisterWarning', () => {
  it('has none while the deadline runs and nothing is reported to LADV', () => {
    expect(unregisterWarning(event, null, before)).toBeNull()
    expect(unregisterWarning(event, [], before)).toBeNull()
    expect(unregisterWarning({ ...event, registrationDeadline: null }, null, after)).toBeNull()
  })

  it('warns that there is no way back after the deadline', () => {
    expect(unregisterWarning(event, null, after)).toBe(EXPIRED)
    expect(unregisterWarning(event, [], after)).toBe(EXPIRED)
  })

  it('warns members who are reported to LADV before the deadline', () => {
    expect(unregisterWarning(event, reported, before)).toBe(REPORTED)
  })

  it('gives both warnings when both apply', () => {
    expect(unregisterWarning(event, reported, after)).toBe(`${EXPIRED} ${REPORTED}`)
  })

  it('ignores deadlines that do not lock the registration', () => {
    expect(unregisterWarning({ ...event, type: 'competition' }, null, after)).toBeNull()
  })
})
