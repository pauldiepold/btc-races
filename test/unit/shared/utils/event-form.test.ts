import { describe, expect, it } from 'vitest'
import {
  completeLink,
  createEventBody,
  emptyEventForm,
  eventFormAction,
  eventFormTexts,
  eventFormType,
  isDeadlineAfterEvent,
  type EventFormValues,
} from '~~/shared/utils/event-form'

const now = new Date('2026-05-10T10:00:00Z')

function values(changes: Partial<EventFormValues> = {}): EventFormValues {
  return { ...emptyEventForm(), name: 'Bahntraining', date: '2026-05-14', ...changes }
}

describe('eventFormType', () => {
  it.each(['training', 'competition', 'social'])('takes the type from the address: %s', (type) => {
    expect(eventFormType(type)).toBe(type)
  })

  it.each([undefined, null, '', 'mond', 'ladv', 'ladv_external'])('falls back to training: %s', (type) => {
    expect(eventFormType(type)).toBe('training')
  })
})

describe('eventFormAction', () => {
  const action = (changes: Partial<EventFormValues>) => eventFormAction(values(changes), 'training', now)

  it('is ready with just a name and a date', () => {
    expect(action({})).toEqual({ label: 'Training erstellen', disabled: false })
  })

  it.each([
    ['training', 'Training erstellen'],
    ['competition', 'Wettkampf erstellen'],
    ['social', 'Social-Event erstellen'],
  ] as const)('names the type: %s', (type, label) => {
    expect(eventFormAction(values(), type, now).label).toBe(label)
  })

  it.each([
    ['Name fehlt', { name: '  ' }],
    ['Datum fehlt', { date: '' }],
    ['Datum liegt zurück', { date: '2026-05-09' }],
    ['Ende liegt vor dem Start', { startTime: '18:30', endTime: '17:00' }],
    ['Link stimmt nicht', { announcementLink: 'kein link' }],
  ])('is locked and says why: %s', (label, changes) => {
    expect(action(changes)).toEqual({ label, disabled: true })
  })

  it('names the first problem only', () => {
    const all = { name: '', date: '', startTime: '18:30', endTime: '17:00', announcementLink: 'x' }
    expect(action(all).label).toBe('Name fehlt')
    expect(action({ ...all, name: 'A' }).label).toBe('Datum fehlt')
    expect(action({ ...all, name: 'A', date: '2026-05-09' }).label).toBe('Datum liegt zurück')
    expect(action({ ...all, name: 'A', date: '2026-05-10' }).label).toBe('Ende liegt vor dem Start')
  })

  it('accepts today in Berlin time', () => {
    // In Berlin ist schon der 11. Mai.
    const afterMidnight = new Date('2026-05-10T22:30:00Z')
    expect(eventFormAction(values({ date: '2026-05-11' }), 'training', afterMidnight).disabled).toBe(false)
    expect(eventFormAction(values({ date: '2026-05-10' }), 'training', afterMidnight).label).toBe('Datum liegt zurück')
  })

  it('accepts an end equal to the start and a link without https://', () => {
    expect(action({ startTime: '18:30', endTime: '18:30', announcementLink: 'example.org' }).disabled).toBe(false)
  })
})

describe('completeLink', () => {
  it.each([
    ['example.org/lauf', 'https://example.org/lauf'],
    ['  www.example.org ', 'https://www.example.org'],
    ['https://example.org/a?b=c#d', 'https://example.org/a?b=c#d'],
    ['http://example.org', 'http://example.org'],
    ['HTTPS://example.org', 'HTTPS://example.org'],
    ['laufen-in-köln.de', 'https://laufen-in-köln.de'],
    ['example.org:8080/x', 'https://example.org:8080/x'],
  ])('turns %s into %s', (link, expected) => {
    expect(completeLink(link)).toBe(expected)
  })

  it.each(['abc', 'https://', 'https://abc', 'zwei worte.de', 'ftp://example.org', 'javascript:alert(1)', 'mail@example.org'])(
    'rejects %s',
    (link) => {
      expect(completeLink(link)).toBeNull()
    },
  )
})

describe('isDeadlineAfterEvent', () => {
  it('is true only when both dates are set and the deadline is later', () => {
    expect(isDeadlineAfterEvent(values({ registrationDeadline: '2026-05-15' }))).toBe(true)
    expect(isDeadlineAfterEvent(values({ registrationDeadline: '2026-05-14' }))).toBe(false)
    expect(isDeadlineAfterEvent(values({ registrationDeadline: '' }))).toBe(false)
    expect(isDeadlineAfterEvent(values({ date: '', registrationDeadline: '2026-05-15' }))).toBe(false)
  })
})

describe('createEventBody', () => {
  const full = values({
    name: ' Parklauf Nord ',
    startTime: '09:00',
    endTime: '12:00',
    location: ' Volkspark Nord ',
    description: ' Startunterlagen ab 8 Uhr. ',
    registrationDeadline: '2026-05-12',
    raceType: 'road',
    championshipType: 'bbm',
    priority: 'B',
    announcementLink: 'example.org/parklauf',
  })
  const common = {
    name: 'Parklauf Nord',
    date: '2026-05-14',
    startTime: '09:00',
    duration: 180,
    location: 'Volkspark Nord',
    description: 'Startunterlagen ab 8 Uhr.',
    announcementLink: 'https://example.org/parklauf',
  }

  it('sends everything an admin entered for a competition', () => {
    expect(createEventBody(full, 'competition', { canSetPriority: true })).toEqual({
      type: 'competition',
      ...common,
      registrationDeadline: '2026-05-12',
      raceType: 'road',
      championshipType: 'bbm',
      priority: 'B',
    })
  })

  it('leaves out the priority without the right to set it', () => {
    expect(createEventBody(full, 'competition', { canSetPriority: false })).not.toHaveProperty('priority')
  })

  it('leaves out competition details for other types', () => {
    expect(createEventBody(full, 'training', { canSetPriority: true })).toEqual({ type: 'training', ...common })
  })

  it('sends null for empty fields and no duration when the end equals the start', () => {
    expect(createEventBody(values({ startTime: '18:30', endTime: '18:30' }), 'social', { canSetPriority: false })).toEqual({
      type: 'social',
      name: 'Bahntraining',
      date: '2026-05-14',
      startTime: '18:30',
      duration: null,
      location: null,
      description: null,
      announcementLink: null,
    })
  })
})

describe('eventFormTexts', () => {
  it('calls the link of a competition „Ausschreibung“, also for LADV types', () => {
    expect(eventFormTexts('competition').linkLabel).toBe('Ausschreibung')
    expect(eventFormTexts('ladv').createTitle).toBe('Neuer Wettkampf')
    expect(eventFormTexts('training').linkLabel).toBe('Link')
  })
})
