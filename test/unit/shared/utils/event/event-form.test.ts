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
  switchMultiDay,
  type EditableEvent,
  type EventFormValues,
} from '~~/shared/utils/event/event-form'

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
    endDate: null,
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

/** Mehrtägiges Event, am 10. Mai (`now`) läuft es. */
function camp(changes: Partial<EditableEvent> = {}): EditableEvent {
  return event({ type: 'social', date: '2026-05-08', endDate: '2026-05-12', startTime: null, duration: null, ...changes })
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

describe('eventFormAction for several days', () => {
  const action = (changes: Partial<EventFormValues>) =>
    eventFormAction(values({ multiDay: true, endDate: '2026-05-18', ...changes }), 'social', now)

  it('is ready with a last day after the first', () => {
    expect(action({})).toEqual({ label: 'Social-Event erstellen', disabled: false })
    expect(action({ endDate: '2026-05-15' }).disabled).toBe(false)
    expect(action({ date: '2026-12-30', endDate: '2027-01-02' }).disabled).toBe(false)
  })

  it.each([
    ['Erster Tag fehlt', { date: '', endDate: '' }],
    ['Erster Tag liegt zurück', { date: '2026-05-09' }],
    ['Letzter Tag fehlt', { endDate: '' }],
    ['Letzter Tag liegt zu früh', { endDate: '2026-05-14' }],
    ['Letzter Tag liegt zu früh', { endDate: '2026-05-13' }],
  ])('is locked and says why: %s', (label, changes) => {
    expect(action(changes)).toEqual({ label, disabled: true })
  })

  const edit = (saved: EditableEvent, changes: Partial<EventFormValues>) =>
    eventFormAction(edited(saved, changes), saved.type, now, { event: saved, canSetPriority: true })
  const ready = { label: 'Änderungen speichern', disabled: false }

  it('allows correcting and extending a running event', () => {
    expect(edit(camp(), { name: 'Lager' })).toEqual(ready)
    expect(edit(camp(), { endDate: '2026-05-14' })).toEqual(ready)
    expect(edit(camp(), { endDate: '2026-05-10' })).toEqual(ready)
    expect(edit(camp(), {}).disabled).toBe(true)
  })

  it('does not move the last day into the past', () => {
    expect(edit(camp(), { endDate: '2026-05-09' })).toEqual({ label: 'Letzter Tag liegt zurück', disabled: true })
    expect(edit(camp(), { multiDay: false, endDate: '' })).toEqual({ label: 'Datum liegt zurück', disabled: true })
    expect(edit(camp(), { multiDay: false, endDate: '', date: '2026-05-10' })).toEqual(ready)
  })

  it('allows correcting a past event as long as its days stay the same', () => {
    const past = camp({ date: '2026-05-01', endDate: '2026-05-05' })
    expect(edit(past, { name: 'Lager' })).toEqual(ready)
    expect(edit(past, { endDate: '2026-05-06' })).toEqual({ label: 'Letzter Tag liegt zurück', disabled: true })
  })

  it('asks for the first day of an event that had no date', () => {
    expect(edit(event({ date: null }), { multiDay: true, startTime: '', endTime: '', endDate: '2026-05-18' }))
      .toEqual({ label: 'Erster Tag fehlt', disabled: true })
  })
})

describe('switchMultiDay', () => {
  const single = eventFormValues(event())
  const moved = eventFormValues(event({ startTime: '14:00' }))
  const multi = eventFormValues(camp())

  /** Schaltet ein und wieder aus oder umgekehrt. Dazwischen kommt der Stand `savedBack` an. */
  function thereAndBack(values: EventFormValues, saved: EventFormValues, savedBack = saved, between: Partial<EventFormValues> = {}) {
    const there = switchMultiDay(values, !values.multiDay, saved)
    const current = { ...followEvent(there.values, saved, savedBack), ...between }
    return switchMultiDay(current, values.multiDay, savedBack, there.hidden).values
  }

  it('replaces the times by an empty last day', () => {
    expect(switchMultiDay(values({ startTime: '18:30', endTime: '20:00' }), true, emptyEventForm()).values)
      .toEqual(values({ multiDay: true, startTime: '', endTime: '', endDate: '' }))
  })

  it('brings back own input', () => {
    const typed = values({ startTime: '18:30', endTime: '20:00' })
    expect(thereAndBack(typed, emptyEventForm())).toEqual(typed)
    const typedDays = values({ multiDay: true, endDate: '2026-05-18' })
    expect(thereAndBack(typedDays, emptyEventForm())).toEqual(typedDays)
    expect(thereAndBack({ ...single, startTime: '', endTime: '' }, single)).toMatchObject({ startTime: '', endTime: '' })
  })

  it('shows the saved times when a resumed draft with several days is switched back', () => {
    const draft = { ...moved, multiDay: true, startTime: '', endTime: '', endDate: '2026-05-18' }
    expect(switchMultiDay(draft, false, moved).values).toEqual(moved)
  })

  it('follows what others have saved between switching there and back', () => {
    expect(thereAndBack(single, single, moved)).toEqual(moved)
    const longer = eventFormValues(camp({ endDate: '2026-05-14' }))
    expect(thereAndBack(multi, multi, longer)).toEqual(longer)
  })

  it('keeps own times and an own last day over what others have saved meanwhile', () => {
    expect(thereAndBack({ ...single, startTime: '08:00', endTime: '11:00' }, single, moved)).toMatchObject({ startTime: '08:00', endTime: '11:00' })
    expect(thereAndBack({ ...single, endTime: '17:30' }, single, moved)).toMatchObject({ startTime: '14:00', endTime: '17:30' })
    expect(thereAndBack({ ...multi, endDate: '2026-05-13' }, multi, eventFormValues(camp({ endDate: '2026-05-14' }))).endDate).toBe('2026-05-13')
  })

  it('keeps the end that stood next to an own start', () => {
    expect(thereAndBack({ ...single, startTime: '08:00' }, single, moved)).toMatchObject({ startTime: '08:00', endTime: '12:00' })
  })

  it('moves the saved last day along with an own first day', () => {
    expect(thereAndBack(multi, multi, multi, { date: '2026-05-20' })).toMatchObject({ date: '2026-05-20', endDate: '2026-05-24' })
  })

  it('forgets an own last day that no longer fits the first', () => {
    expect(thereAndBack({ ...multi, endDate: '2026-05-13' }, multi, multi, { date: '2026-05-20' }).endDate).toBe('')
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
      multiDay: false,
      endDate: '',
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

  it('shows first and last day of a multi-day event', () => {
    expect(eventFormValues(camp())).toMatchObject({ date: '2026-05-08', multiDay: true, endDate: '2026-05-12', startTime: '', endTime: '' })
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

  it('replaces the times by a last day and the other way round', () => {
    expect(patch(event(), { multiDay: true, startTime: '', endTime: '', endDate: '2026-05-18' }))
      .toEqual({ endDate: '2026-05-18', startTime: null, duration: null })
    expect(patch(camp(), { multiDay: false, endDate: '', date: '2026-05-14', startTime: '10:00', endTime: '11:00' }))
      .toEqual({ endDate: null, date: '2026-05-14', startTime: '10:00', duration: 60 })
  })

  it('drops an old duration the form does not show when the event gets a last day', () => {
    expect(patch(event({ startTime: null, duration: 90 }), { multiDay: true, startTime: '', endTime: '', endDate: '2026-05-18' }))
      .toEqual({ endDate: '2026-05-18', duration: null })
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

describe('followEvent with several days', () => {
  const follow = (before: EditableEvent, own: Partial<EventFormValues>, after: EditableEvent) =>
    followEvent(edited(before, own), eventFormValues(before), eventFormValues(after))
  const switchedOn = { multiDay: true, startTime: '', endTime: '', endDate: '2026-05-18' }

  it('takes over a new last day and keeps an own one', () => {
    expect(follow(camp(), { name: 'Lager' }, camp({ endDate: '2026-05-15' }))).toMatchObject({ name: 'Lager', endDate: '2026-05-15' })
    expect(follow(camp(), { endDate: '2026-05-20' }, camp({ endDate: '2026-05-15' }))).toMatchObject({ endDate: '2026-05-20' })
  })

  it('keeps the last day that stood next to an own first day', () => {
    expect(follow(camp(), { date: '2026-05-10' }, camp({ endDate: '2026-05-20' }))).toMatchObject({ date: '2026-05-10', endDate: '2026-05-12' })
  })

  it('moves the last day others have added along with an own first day', () => {
    const single = event({ date: '2026-05-11', startTime: null, duration: null })
    expect(follow(single, { date: '2026-05-13' }, camp({ date: '2026-05-11', endDate: '2026-05-15' })))
      .toMatchObject({ multiDay: true, date: '2026-05-13', endDate: '2026-05-17' })
  })

  it('keeps an own switch without the times others have set', () => {
    expect(follow(event(), switchedOn, event({ startTime: '10:00' }))).toMatchObject(switchedOn)
    expect(follow(camp(), { multiDay: false, endDate: '', startTime: '10:00' }, camp({ endDate: '2026-05-20' })))
      .toMatchObject({ multiDay: false, endDate: '', startTime: '10:00' })
  })

  it('follows a switch of others and drops own input that has no place anymore', () => {
    const nowCamp = camp({ date: '2026-05-14', endDate: '2026-05-18' })
    expect(follow(event(), { startTime: '08:00', endTime: '10:00' }, nowCamp)).toMatchObject(switchedOn)
    expect(follow(camp(), { endDate: '2026-05-20' }, event())).toMatchObject({ multiDay: false, endDate: '', startTime: '09:00', endTime: '12:00' })
  })
})

describe('notifiedCount', () => {
  const registrations = (['registered', 'yes', 'maybe', 'no', 'canceled'] as const).map((status, i) => ({ status, userId: i + 1 }))
  const EDITOR = 99
  function count(changes: Partial<EventFormValues>, saved: Partial<EditableEvent> = {}, regs = registrations, editorId = EDITOR) {
    return notifiedCount(edited(event(saved), changes), { ...event(saved), registrations: regs }, editorId, now)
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
    expect(count({ location: 'Potsdam' }, {}, [{ status: 'no', userId: 1 }])).toBe(0)
  })

  it('leaves out whoever makes the change', () => {
    expect(count({ location: 'Potsdam' }, {}, registrations, 1)).toBe(2)
    expect(count({ location: 'Potsdam' }, {}, [{ status: 'registered', userId: 1 }], 1)).toBe(0)
  })

  it('counts for an event without a date and for a past one moved to the future', () => {
    expect(count({ location: 'Potsdam' }, { date: null })).toBe(3)
    expect(count({ date: '2026-05-20' }, { date: '2026-05-09' })).toBe(3)
  })
})

describe('notifiedCount — several days', () => {
  const registrations = [{ status: 'registered' as const, userId: 1 }]
  // Am 10. Mai (`now`) läuft das Lager vom 8. bis 12.
  function count(changes: Partial<EventFormValues>, saved: Partial<EditableEvent> = {}) {
    return notifiedCount(edited(camp(saved), changes), { ...camp(saved), registrations }, 99, now)
  }

  it('counts when the last day changes', () => {
    expect(count({ endDate: '2026-05-14' })).toBe(1)
    expect(count({})).toBe(0)
  })

  it('counts while the event is running, up to its last day', () => {
    expect(count({ location: 'Potsdam' })).toBe(1)
    expect(count({ location: 'Potsdam' }, { endDate: '2026-05-10' })).toBe(1)
    expect(count({ location: 'Potsdam' }, { endDate: '2026-05-09' })).toBe(0)
  })

  it('counts when an event is switched to several days and back', () => {
    const single = event({ startTime: null, duration: null })
    const switched = { ...eventFormValues(single), multiDay: true, endDate: '2026-05-16' }
    expect(notifiedCount(switched, { ...single, registrations }, 99, now)).toBe(1)
    expect(count({ multiDay: false, endDate: '', date: '2026-05-11' })).toBe(1)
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

  it('compares with the last day', () => {
    const several = { multiDay: true, endDate: '2026-05-16' }
    expect(isDeadlineAfterEvent(values({ ...several, registrationDeadline: '2026-05-16' }))).toBe(false)
    expect(isDeadlineAfterEvent(values({ ...several, registrationDeadline: '2026-05-17' }))).toBe(true)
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
    endDate: null,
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

  it('sends the last day instead of times', () => {
    expect(createEventBody(values({ multiDay: true, endDate: '2026-05-18' }), 'social', { canSetPriority: false }))
      .toMatchObject({ date: '2026-05-14', endDate: '2026-05-18', startTime: null, duration: null })
  })

  it('sends null for empty fields and no duration when the end equals the start', () => {
    expect(createEventBody(values({ startTime: '18:30', endTime: '18:30' }), 'social', { canSetPriority: false })).toEqual({
      type: 'social',
      name: 'Bahntraining',
      date: '2026-05-14',
      endDate: null,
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
