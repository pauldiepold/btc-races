import { describe, expect, it } from 'vitest'
import {
  completeLink,
  createEventBody,
  emptyEventForm,
  eventFormAction,
  eventFormTexts,
  eventFormType,
  eventFormValues,
  eventPatch,
  followEvent,
  isDeadlineAfterEvent,
  notifiedCount,
  notifiedLabel,
  type EditableEvent,
  type EventFormValues,
} from '~~/shared/utils/event-form'

const now = new Date('2026-05-10T10:00:00Z')

function values(changes: Partial<EventFormValues> = {}): EventFormValues {
  return { ...emptyEventForm(), name: 'Bahntraining', date: '2026-05-14', ...changes }
}

/** Gespeichertes Event, wie es die API liefert. */
function event(changes: Partial<EditableEvent> = {}): EditableEvent {
  return {
    type: 'competition',
    name: 'Parklauf Nord',
    date: '2026-05-14',
    startTime: '09:00',
    duration: 180,
    location: 'Volkspark Nord',
    description: 'Startunterlagen ab 8 Uhr.',
    registrationDeadline: '2026-05-12',
    raceType: 'road',
    championshipType: 'bbm',
    priority: 'B',
    announcementLink: 'https://example.org/parklauf',
    cancelledAt: null,
    ...changes,
  }
}

/** Formular zu einem Event, in dem jemand etwas geändert hat. */
function edited(saved: EditableEvent, changes: Partial<EventFormValues>): EventFormValues {
  return { ...eventFormValues(saved), ...changes }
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

describe('eventFormAction when editing', () => {
  function action(saved: EditableEvent, changes: Partial<EventFormValues>) {
    return eventFormAction(edited(saved, changes), saved.type, now, { event: saved, canSetPriority: true })
  }
  const ready = { label: 'Änderungen speichern', disabled: false }
  const locked = { label: 'Änderungen speichern', disabled: true }

  it('is locked until something changes, and again after changing it back', () => {
    expect(action(event(), {})).toEqual(locked)
    expect(action(event(), { startTime: '10:00' })).toEqual(ready)
    expect(action(event(), { startTime: '09:00' })).toEqual(locked)
    expect(action(event(), { name: 'Parklauf Nord ' })).toEqual(locked)
  })

  it('names what is missing before it asks for a change', () => {
    expect(action(event(), { name: '' })).toEqual({ label: 'Name fehlt', disabled: true })
    expect(action(event(), { date: '' })).toEqual({ label: 'Datum fehlt', disabled: true })
    expect(action(event(), { endTime: '08:00' })).toEqual({ label: 'Ende liegt vor dem Start', disabled: true })
    expect(action(event(), { announcementLink: 'kein link' })).toEqual({ label: 'Link stimmt nicht', disabled: true })
  })

  it('allows correcting a past event but not moving one into the past', () => {
    const past = event({ date: '2026-05-01' })
    expect(action(past, { name: 'Korrigiert' })).toEqual(ready)
    expect(action(past, { date: '2026-05-02' })).toEqual({ label: 'Datum liegt zurück', disabled: true })
    expect(action(event(), { date: '2026-05-09' })).toEqual({ label: 'Datum liegt zurück', disabled: true })
    expect(action(past, { date: '2026-05-10' })).toEqual(ready)
  })

  it('does not ask for a date the event never had', () => {
    expect(action(event({ date: null }), { name: 'Neu' })).toEqual(ready)
  })

  it('does not complain about an old link nobody touched', () => {
    const saved = event({ announcementLink: 'https://intranet' })
    expect(action(saved, { name: 'Neu' })).toEqual(ready)
    expect(action(saved, { announcementLink: '' })).toEqual(ready)
  })

  it('does not check the link of LADV events, it is not part of their form', () => {
    expect(action(event({ type: 'ladv', announcementLink: null }), { name: 'Neu', announcementLink: 'x' })).toEqual(ready)
  })
})

describe('eventFormValues', () => {
  it('shows the saved event', () => {
    expect(eventFormValues(event())).toEqual({
      name: 'Parklauf Nord',
      date: '2026-05-14',
      startTime: '09:00',
      endTime: '12:00',
      location: 'Volkspark Nord',
      registrationDeadline: '2026-05-12',
      raceType: 'road',
      championshipType: 'bbm',
      priority: 'B',
      description: 'Startunterlagen ab 8 Uhr.',
      announcementLink: 'https://example.org/parklauf',
    })
  })

  it('leaves out what is not there', () => {
    const bare = event({
      name: 'Ohne alles', date: null, startTime: null, duration: null, location: null, description: null,
      registrationDeadline: null, raceType: null, championshipType: 'none', priority: null, announcementLink: null,
    })
    expect(eventFormValues(bare)).toEqual({ ...emptyEventForm(), name: 'Ohne alles' })
  })

  it.each([
    ['without a start', { startTime: null, duration: 90 }],
    ['past midnight', { startTime: '22:00', duration: 150 }],
    ['for several days', { startTime: '18:00', duration: 48 * 60 }],
  ])('has no end for a duration %s', (_, times) => {
    expect(eventFormValues(event(times)).endTime).toBe('')
  })
})

describe('eventPatch', () => {
  function patch(saved: EditableEvent, changes: Partial<EventFormValues>, canSetPriority = true) {
    return eventPatch(edited(saved, changes), saved, { canSetPriority })
  }

  it('contains only what changed', () => {
    expect(patch(event(), {})).toEqual({})
    expect(patch(event(), { location: ' Potsdam ' })).toEqual({ location: 'Potsdam' })
    expect(patch(event(), { date: '2026-05-15', raceType: 'trail' })).toEqual({ date: '2026-05-15', raceType: 'trail' })
  })

  it('sends null for emptied fields', () => {
    const emptied = { location: '', description: ' ', registrationDeadline: '', raceType: null, priority: null, announcementLink: '' }
    expect(patch(event(), emptied)).toEqual({
      location: null, description: null, registrationDeadline: null, raceType: null, priority: null, announcementLink: null,
    })
  })

  it('ignores white space around saved texts', () => {
    expect(patch(event({ name: ' Parklauf ', description: 'Text\n' }), {})).toEqual({})
  })

  it('sends start and duration only when they change', () => {
    expect(patch(event(), { startTime: '10:00', endTime: '13:00' })).toEqual({ startTime: '10:00' })
    expect(patch(event(), { endTime: '' })).toEqual({ duration: null })
    expect(patch(event(), { endTime: '09:00' })).toEqual({ duration: null })
    expect(patch(event(), { startTime: '10:00' })).toEqual({ startTime: '10:00', duration: 120 })
    expect(patch(event(), { startTime: '', endTime: '' })).toEqual({ startTime: null, duration: null })
  })

  it('sends a new end as time of day, because others may have moved the start', () => {
    expect(patch(event(), { endTime: '11:00' })).toEqual({ endTime: '11:00' })
  })

  it.each([
    ['without a start', { startTime: null, duration: 90 }],
    ['for several days', { startTime: '18:00', duration: 48 * 60 }],
  ])('keeps an old duration %s until someone changes start or end', (_, times) => {
    const saved = event(times)
    expect(patch(saved, { name: 'Neu' })).toEqual({ name: 'Neu' })
    expect(patch(saved, { startTime: '10:00' })).toEqual({ startTime: '10:00', duration: null })
    expect(patch(saved, { startTime: '17:00', endTime: '19:00' })).toEqual({ startTime: '17:00', duration: 120 })
  })

  it('treats both ways of saving “no championship” alike', () => {
    expect(patch(event({ championshipType: 'none' }), {})).toEqual({})
    expect(patch(event({ championshipType: null }), {})).toEqual({})
    expect(patch(event({ championshipType: 'none' }), { championshipType: 'dm' })).toEqual({ championshipType: 'dm' })
    expect(patch(event(), { championshipType: null })).toEqual({ championshipType: null })
  })

  it('leaves out what the person or the type does not allow', () => {
    expect(patch(event(), { priority: 'A' }, false)).toEqual({})
    const all = { raceType: 'trail', championshipType: 'dm', priority: 'A', registrationDeadline: '2026-05-01' } as const
    expect(patch(event({ type: 'training' }), all)).toEqual({})
    expect(patch(event({ type: 'ladv', announcementLink: null }), { announcementLink: 'https://example.org' })).toEqual({})
  })
})

describe('followEvent', () => {
  it('takes over what others changed and keeps the own input', () => {
    const before = event()
    const after = event({ location: 'Potsdam', description: 'Neu', startTime: '10:00' })
    const values = edited(before, { description: 'Von mir', priority: 'A' })
    expect(followEvent(values, eventFormValues(before), eventFormValues(after))).toEqual({
      ...eventFormValues(after),
      description: 'Von mir',
      priority: 'A',
    })
  })

  it.each([
    ['an own start keeps its end', { startTime: '08:00' }, { startTime: '10:00' }, { startTime: '08:00', endTime: '12:00' }],
    ['an own end follows a new start', { endTime: '14:00' }, { startTime: '10:00' }, { startTime: '10:00', endTime: '14:00' }],
    ['an own end is dropped without a start', { endTime: '14:00' }, { startTime: null }, { startTime: '', endTime: '' }],
  ])('%s', (_, own, others, expected) => {
    const before = event()
    const after = event(others)
    expect(followEvent(edited(before, own), eventFormValues(before), eventFormValues(after))).toMatchObject(expected)
  })
})

describe('notifiedCount', () => {
  const registrations = (['registered', 'yes', 'maybe', 'no', 'canceled'] as const).map(status => ({ status }))
  function count(changes: Partial<EventFormValues>, saved: Partial<EditableEvent> = {}, regs = registrations) {
    return notifiedCount(edited(event(saved), changes), { ...event(saved), registrations: regs }, now)
  }

  it('counts everyone who takes part or might when date, start or location change', () => {
    expect(count({ date: '2026-05-15' })).toBe(3)
    expect(count({ startTime: '10:00' })).toBe(3)
    expect(count({ location: 'Potsdam' })).toBe(3)
  })

  it.each([
    ['nothing changed', {}, {}],
    ['only other fields changed', { name: 'Neu', endTime: '13:00', description: 'Neu' }, {}],
    ['the location only got white space', { location: 'Volkspark Nord ' }, {}],
    ['the event is cancelled', { location: 'Potsdam' }, { cancelledAt: new Date('2026-05-01') }],
    ['the event is past', { location: 'Potsdam' }, { date: '2026-05-09' }],
    ['the new date is past', { date: '2026-05-09' }, {}],
  ])('is 0 when %s', (_, changes, saved) => {
    expect(count(changes, saved)).toBe(0)
  })

  it('is 0 when nobody is registered', () => {
    expect(count({ location: 'Potsdam' }, {}, [{ status: 'no' }])).toBe(0)
  })

  it('counts for an event without a date and for a past one moved to the future', () => {
    expect(count({ location: 'Potsdam' }, { date: null })).toBe(3)
    expect(count({ date: '2026-05-20' }, { date: '2026-05-09' })).toBe(3)
  })
})

describe('notifiedLabel', () => {
  it('uses the singular for one person', () => {
    expect(notifiedLabel(1)).toBe('1 Angemeldeter wird benachrichtigt.')
    expect(notifiedLabel(9)).toBe('9 Angemeldete werden benachrichtigt.')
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
