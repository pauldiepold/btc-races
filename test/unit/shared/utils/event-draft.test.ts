import { describe, expect, it } from 'vitest'
import { eventDraftKey, eventDraftRules, type EventDraft } from '~~/shared/utils/event-draft'
import { emptyEventForm, eventFormAction, eventPatch, type EditableEvent, type EventFormValues } from '~~/shared/utils/event-form'
import { writeDraft } from '~~/shared/utils/form-draft'
import { createStorage } from '../../../helpers/storage'

const now = new Date('2026-05-08T19:14:00Z')
const savedAt = '2026-05-08T19:14:00.000Z'
const empty = emptyEventForm()
const saved: EventFormValues = {
  ...empty, name: 'Parklauf', date: '2026-05-14', startTime: '09:00', endTime: '12:00', location: 'Volkspark', raceType: 'road',
}

/** Formular, in das jemand ausgehend von `start` etwas eingegeben hat. */
const typed = (start: EventFormValues, changes: Partial<EventFormValues>) =>
  ({ ...eventDraftRules.fresh(start), values: { ...start, ...changes } })
const record = (start: EventFormValues, changes: Partial<EventFormValues>) =>
  eventDraftRules.record(typed(start, changes), start, now).draft
const resume = (changes: EventDraft['changes'], current: EventFormValues) =>
  eventDraftRules.resume(eventDraftRules.fresh(current), { savedAt, changes }, current)

describe('eventDraftKey', () => {
  it('keeps drafts apart by member, by type of a new event and by edited event', () => {
    const keys = [
      eventDraftKey(7, { type: 'training' }),
      eventDraftKey(7, { type: 'competition' }),
      eventDraftKey(8, { type: 'training' }),
      eventDraftKey(7, { eventId: '1' }),
      eventDraftKey(7, { eventId: '12' }),
    ]
    expect(new Set(keys).size).toBe(keys.length)
  })
})

describe('what ends up in the draft', () => {
  it('holds only what was changed', () => {
    expect(record(saved, { location: 'Potsdam', raceType: null })).toEqual({ savedAt, changes: { location: 'Potsdam', raceType: null } })
    expect(record(empty, { name: 'Bahntraining' })).toEqual({ savedAt, changes: { name: 'Bahntraining' } })
  })

  it('holds a new start together with the end, but a new end alone', () => {
    expect(record(saved, { startTime: '08:00' })?.changes).toEqual({ startTime: '08:00', endTime: '12:00' })
    expect(record(saved, { endTime: '11:00' })?.changes).toEqual({ endTime: '11:00' })
  })

  it('is not needed while nothing but white space changed', () => {
    expect(record(saved, {})).toBeNull()
    expect(record(saved, { name: 'Parklauf ' })).toBeNull()
    expect(record(empty, { description: '\n' })).toBeNull()
  })
})

describe('reading a draft', () => {
  const key = eventDraftKey(7, { type: 'training' })
  const read = (stored: unknown) => eventDraftRules.read(createStorage({ [key]: JSON.stringify(stored) }), key)

  it('finds the draft again', () => {
    const storage = createStorage()
    const draft = record(saved, { date: '', startTime: '', endTime: '', raceType: 'trail', championshipType: 'dm', priority: 'A' })!
    writeDraft(storage, key, draft)
    expect(eventDraftRules.read(storage, key)).toEqual(draft)
  })

  it('leaves out what the form does not understand', () => {
    const changes = { name: 'Lauf', date: 'morgen', raceType: 'mond', priority: 5, letzterTag: '2026-05-20' }
    expect(read({ savedAt, changes })).toEqual({ savedAt, changes: { name: 'Lauf' } })
  })

  it('takes a new end alone, but a new start only with a readable end', () => {
    expect(read({ savedAt, changes: { endTime: '11:00' } })?.changes).toEqual({ endTime: '11:00' })
    expect(read({ savedAt, changes: { name: 'Lauf', startTime: 'früh', endTime: '11:00' } })?.changes).toEqual({ name: 'Lauf' })
    expect(read({ savedAt, changes: { name: 'Lauf', startTime: '09:00' } })?.changes).toEqual({ name: 'Lauf' })
    expect(read({ savedAt, changes: { name: 'Lauf', startTime: '09:00', endTime: 'spät' } })?.changes).toEqual({ name: 'Lauf' })
  })

  it.each([
    ['nothing', null],
    ['no changes', { savedAt }],
    ['changes that are no object', { savedAt, changes: 'Lauf' }],
    ['nothing understandable', { savedAt, changes: { mond: 1 } }],
    ['an unknown time', { savedAt: 'gestern', changes: { name: 'Lauf' } }],
  ])('ignores an unreadable draft: %s', (_, stored) => {
    expect(read(stored)).toBeNull()
  })
})

describe('resuming a draft', () => {
  it('puts a new event back and says when it was written', () => {
    const form = resume({ name: 'Bahntraining', startTime: '18:30', endTime: '' }, empty)
    expect(form.values).toEqual({ ...empty, name: 'Bahntraining', startTime: '18:30' })
    expect(form.shownAt).toBe(savedAt)
  })

  it('lays the changes on the current event and keeps what others changed', () => {
    const current = { ...saved, description: 'Von anderen', startTime: '10:00', endTime: '13:00' }
    expect(resume({ location: 'Potsdam' }, current).values).toEqual({ ...current, location: 'Potsdam' })
  })

  it('keeps the start others have set when only the end was changed', () => {
    const draft = record(saved, { endTime: '14:00' })!
    const current = { ...saved, startTime: '09:30', endTime: '12:30' }
    expect(resume(draft.changes, current).values).toEqual({ ...current, endTime: '14:00' })
  })

  it('drops an own end if the event has no start anymore', () => {
    const form = resume({ endTime: '14:00' }, { ...saved, startTime: '', endTime: '' })
    expect(form.values).toMatchObject({ startTime: '', endTime: '' })
    expect(form.shownAt).toBeNull()
  })

  it('shows no draft if the event says the same by now', () => {
    expect(resume({ location: 'Potsdam' }, { ...saved, location: 'Potsdam' }).shownAt).toBeNull()
  })

  it('locks the button if the date has passed since', () => {
    const form = resume({ name: 'Bahntraining', date: '2026-05-07' }, empty)
    expect(eventFormAction(form.values, 'training', now)).toEqual({ label: 'Datum liegt zurück', disabled: true })
  })

  it('keeps an old duration the form cannot show', () => {
    const event: EditableEvent = {
      type: 'training', name: 'Trainingslager', date: '2026-05-14', startTime: '18:00', duration: 48 * 60, location: null, description: null,
      registrationDeadline: null, announcementLink: null, raceType: null, championshipType: null, priority: null, cancelledAt: null,
    }
    const current = { ...empty, name: 'Trainingslager', date: '2026-05-14', startTime: '18:00' }
    expect(eventPatch(resume({ location: 'Potsdam' }, current).values, event, { canSetPriority: false })).toEqual({ location: 'Potsdam' })
  })
})

describe('the form when the event is loaded again', () => {
  const newer = { ...saved, description: 'Von anderen', startTime: '10:00', endTime: '13:00' }

  it('takes the event as soon as it is there', () => {
    expect(eventDraftRules.follow({ values: empty, base: null, shownAt: null }, saved, now)).toEqual(eventDraftRules.fresh(saved))
  })

  it('keeps the own changes, follows in everything else and says nothing about it', () => {
    const form = eventDraftRules.follow(typed(saved, { location: 'Potsdam' }), newer, now)
    expect(form.values).toEqual({ ...newer, location: 'Potsdam' })
    expect(form.shownAt).toBeNull()
  })

  it('keeps the time of a resumed draft', () => {
    const form = eventDraftRules.follow(resume({ location: 'Potsdam' }, saved), newer, now)
    expect(form.shownAt).toBe(savedAt)
  })

  it('knows no draft anymore once the event says the same', () => {
    const form = eventDraftRules.follow(resume({ location: 'Potsdam' }, saved), { ...newer, location: 'Potsdam' }, now)
    expect(form.shownAt).toBeNull()
    expect(eventDraftRules.isSame(form.values, { ...newer, location: 'Potsdam' })).toBe(true)
  })
})
