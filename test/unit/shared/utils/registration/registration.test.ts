import { describe, expect, it } from 'vitest'
import {
  isAttending,
  isCommitment,
  ladvReportLabel,
  registrationHint,
  registrationIssue,
  reportingInfo,
  unregisterWarning,
} from '~~/shared/utils/registration/registration'

const reported = [{ discipline: 'L800', ageClass: 'M' }]
const event = { type: 'ladv', registrationDeadline: '2026-05-10' } as const
const before = new Date('2026-05-10T20:00:00Z')
const after = new Date('2026-05-11T08:00:00Z')

const EXPIRED = 'Die Meldefrist ist abgelaufen. Du kannst dich danach nicht wieder anmelden.'
const COACHES = 'Die Coaches melden dich bei LADV. Du bekommst Bescheid, sobald das erledigt ist.'
const REPORTED = 'Du bist schon bei LADV gemeldet. Die Coaches werden informiert.'

describe('isAttending', () => {
  it.each(['registered', 'yes'] as const)('counts %s', (status) => {
    expect(isAttending(status)).toBe(true)
  })

  it.each(['maybe', 'no', 'canceled'] as const)('does not count %s', (status) => {
    expect(isAttending(status)).toBe(false)
  })
})

describe('isCommitment', () => {
  // `null`: keine Anmeldung
  const uncommitted = [null, 'maybe', 'no', 'canceled'] as const
  const committed = ['registered', 'yes'] as const
  const all = [...uncommitted, ...committed]

  it.each(uncommitted.flatMap(before => committed.map(after => [before, after] as const)))('counts changing from %s to %s', (before, after) => {
    expect(isCommitment(before, after)).toBe(true)
  })

  it.each([
    ...all.flatMap(before => uncommitted.map(after => [before, after] as const)),
    ...committed.flatMap(before => committed.map(after => [before, after] as const)),
  ])('does not count changing from %s to %s', (before, after) => {
    expect(isCommitment(before, after)).toBe(false)
  })
})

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

describe('reportingInfo', () => {
  const open = { ...event, date: '2026-05-20', endDate: null, cancelledAt: null }
  const SELF = {
    title: 'Beim Veranstalter selbst anmelden',
    description: 'Die App macht das nicht für dich. Hier trägst du nur ein, ob du startest.',
  }

  it('tells who reports members to the organiser of a competition', () => {
    expect(reportingInfo(open, before)).toEqual({
      title: 'Die Coaches melden dich bei LADV',
      description: 'Du meldest dich nur hier in der App an.',
    })
    expect(reportingInfo({ ...open, type: 'competition' }, before)).toEqual(SELF)
  })

  it('says that the coaches do not report competitions from LADV with their own registration', () => {
    expect(reportingInfo({ ...open, type: 'ladv_external' }, before)).toEqual({
      title: 'Beim Veranstalter selbst anmelden',
      description: 'Der Wettkampf steht in LADV, die Coaches melden dich hier aber nicht. In der App trägst du nur ein, ob du startest.',
    })
  })

  it('has nothing to say about training and social events', () => {
    expect(reportingInfo({ ...open, type: 'training' }, before)).toBeNull()
    expect(reportingInfo({ ...open, type: 'social' }, before)).toBeNull()
  })

  it('stays quiet once members can no longer register in the app', () => {
    expect(reportingInfo(open, after)).toBeNull()
    expect(reportingInfo({ ...open, cancelledAt: '2026-05-01T10:00:00Z' }, before)).toBeNull()
    expect(reportingInfo({ ...open, type: 'competition' }, new Date('2026-05-22T08:00:00Z'))).toBeNull()
  })

  it('keeps reminding members to register themselves after a deadline the app does not enforce', () => {
    expect(reportingInfo({ ...open, type: 'competition' }, after)).toEqual(SELF)
  })
})

describe('registrationIssue', () => {
  const open = { isRegistered: false, deadlineLocked: false, hasOptions: true, selection: reported }

  it('has none when a complete selection can be sent', () => {
    expect(registrationIssue(open)).toBeNull()
    expect(registrationIssue({ ...open, isRegistered: true })).toBeNull()
  })

  it('names what is missing in the selection', () => {
    expect(registrationIssue({ ...open, selection: [] })).toBe('Wähle mindestens eine Disziplin')
    expect(registrationIssue({ ...open, isRegistered: true, selection: [] })).toBe('Wähle mindestens eine Disziplin')
  })

  it('says so when there is nothing to choose from', () => {
    expect(registrationIssue({ ...open, hasOptions: false, selection: [] })).toBe('Keine Disziplinen verfügbar')
  })

  it('keeps members from registering after the deadline', () => {
    expect(registrationIssue({ ...open, deadlineLocked: true })).toBe('Meldefrist abgelaufen')
  })

  it('still lets registered members save their note after the deadline', () => {
    expect(registrationIssue({ isRegistered: true, deadlineLocked: true, hasOptions: false, selection: [] })).toBeNull()
  })
})

describe('registrationHint', () => {
  const open = { type: 'ladv', isRegistered: false, deadlineLocked: false, ladvDisciplines: null } as const

  it('explains that the coaches report to LADV', () => {
    expect(registrationHint(open)).toBe(COACHES)
    expect(registrationHint({ ...open, isRegistered: true, ladvDisciplines: [] }))
      .toBe(COACHES)
  })

  it('tells registered members that the coaches hear about changes once they are reported', () => {
    expect(registrationHint({ ...open, isRegistered: true, ladvDisciplines: reported }))
      .toBe('Du bist schon bei LADV gemeldet. Die Coaches werden über Änderungen informiert.')
  })

  it('does not call members reported who have unregistered', () => {
    expect(registrationHint({ ...open, ladvDisciplines: reported }))
      .toBe(COACHES)
  })

  it('names what is left to do after the deadline', () => {
    expect(registrationHint({ ...open, isRegistered: true, deadlineLocked: true, ladvDisciplines: reported }))
      .toBe('Nach der Meldefrist kannst du nur noch die Notiz ändern oder dich abmelden.')
    expect(registrationHint({ ...open, deadlineLocked: true })).toBeNull()
  })
})

describe('ladvReportLabel', () => {
  it('marks disciplines that are reported to LADV', () => {
    expect(ladvReportLabel(reported, 'L800', 'M')).toBe('Bei LADV gemeldet')
    expect(ladvReportLabel(reported, 'L1K5', 'M')).toBeNull()
    expect(ladvReportLabel([], 'L800', 'M')).toBeNull()
  })

  it('names the reported age class when another one is chosen', () => {
    expect(ladvReportLabel(reported, 'L800', 'M35')).toBe('Bei LADV gemeldet: Männer')
  })

  it('leaves the age class out while none is chosen', () => {
    expect(ladvReportLabel(reported, 'L800', null)).toBe('Bei LADV gemeldet')
    expect(ladvReportLabel(reported, 'L800', '')).toBe('Bei LADV gemeldet')
  })
})
