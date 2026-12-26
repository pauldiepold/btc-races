import { describe, expect, it } from 'vitest'
import type { Event } from '~~/shared/types/db'
import type { EventDetail, EventPublicDetail } from '~~/shared/types/events'
import { generateEventOgDescription, isEventDetail } from '~~/shared/utils/event/events'
import { eventLinkPreview, eventPreviewImage, isEventLinkPreview } from '~~/shared/utils/event/link-preview'

/** Event mit allem, was intern bleiben muss. */
function storedEvent(values: Partial<Event> = {}): Event {
  return {
    id: 4,
    type: 'training',
    name: 'Dienstagstraining',
    date: '2027-01-24',
    endDate: null,
    startTime: '19:00',
    duration: 90,
    location: 'Stadion Lichterfelde',
    description: 'Schlüssel liegt unter der Matte.',
    registrationDeadline: '2027-01-20',
    announcementLink: 'https://example.invalid',
    cancelledAt: null,
    cancelReason: null,
    raceType: null,
    championshipType: null,
    isWrc: 0,
    priority: null,
    ladvId: null,
    ladvData: null,
    ladvLastSync: null,
    createdBy: 2,
    createdAt: new Date('2026-12-01'),
    updatedAt: new Date('2026-12-01'),
    ...values,
  }
}

describe('eventLinkPreview', () => {
  it('tells guests only the essentials of a training', () => {
    expect(eventLinkPreview(storedEvent(), 'abc')).toStrictEqual({
      id: 'abc',
      type: 'training',
      name: 'Dienstagstraining',
      date: '2027-01-24',
      endDate: null,
      cancelledAt: null,
      location: 'Stadion Lichterfelde',
    })
  })

  it('keeps the location of a social to members', () => {
    expect(eventLinkPreview(storedEvent({ type: 'social', name: 'Grillen', location: 'Bei Kim, Gartenweg 3' }), 'abc')).toStrictEqual({
      id: 'abc',
      type: 'social',
      name: 'Grillen',
      date: '2027-01-24',
      endDate: null,
      cancelledAt: null,
    })
  })

  it('tells that an event is cancelled, but not why', () => {
    const cancelledAt = new Date('2027-01-10T10:00:00Z')
    expect(eventLinkPreview(storedEvent({ endDate: '2027-01-26', cancelledAt, cancelReason: 'Trainer krank' }), 'abc')).toStrictEqual({
      id: 'abc',
      type: 'training',
      name: 'Dienstagstraining',
      date: '2027-01-24',
      endDate: '2027-01-26',
      cancelledAt,
      location: 'Stadion Lichterfelde',
    })
  })
})

describe('isEventLinkPreview and isEventDetail', () => {
  it('tell the preview, the public view and the member view apart', () => {
    const event = { ...storedEvent(), id: 'abc', ladvData: null, locationAddress: null, locationMapsUrl: null }
    const preview = eventLinkPreview(storedEvent(), 'abc')
    const publicView: EventPublicDetail = { ...event, registrationCounts: {} }
    const memberView: EventDetail = { ...event, registrations: [], createdByName: null }
    expect([preview, publicView, memberView].map(isEventLinkPreview)).toEqual([true, false, false])
    expect([preview, publicView, memberView].map(isEventDetail)).toEqual([false, false, true])
  })
})

describe('eventPreviewImage', () => {
  it.each([
    ['ladv', 'Wettkampf'],
    ['ladv_external', 'Wettkampf'],
    ['competition', 'Wettkampf'],
    ['training', 'Training'],
  ] as const)('shows category, name, day and location of a %s event', (type, label) => {
    expect(eventPreviewImage(storedEvent({ type }))).toStrictEqual({
      label,
      cancelled: false,
      name: 'Dienstagstraining',
      day: 'So, 24.01.2027',
      place: 'Stadion Lichterfelde',
    })
  })

  it('never shows the location of a social, not even when a member loads the page', () => {
    expect(eventPreviewImage(storedEvent({ type: 'social', name: 'Grillen' }))).toStrictEqual({
      label: 'Social', cancelled: false, name: 'Grillen', day: 'So, 24.01.2027',
    })
  })

  it('says cancelled instead of the category', () => {
    expect(eventPreviewImage(storedEvent({ cancelledAt: new Date() }))).toMatchObject({ label: 'Abgesagt', cancelled: true })
  })

  it('shows the period of a multi-day event', () => {
    expect(eventPreviewImage(storedEvent({ endDate: '2027-01-26' })).day).toBe('24.–26. Jan. 2027')
  })

  it('leaves out what is missing', () => {
    expect(eventPreviewImage(storedEvent({ date: null, location: null }))).toStrictEqual({
      label: 'Training', cancelled: false, name: 'Dienstagstraining',
    })
    expect(eventPreviewImage(storedEvent({ location: '  ' }))).not.toHaveProperty('place')
  })
})

describe('description of an internal event', () => {
  it('names day and location of a training, never its description', () => {
    expect(generateEventOgDescription(eventLinkPreview(storedEvent(), 'abc'))).toBe('24.01.2027 · Stadion Lichterfelde')
  })

  it('names only the day of a social', () => {
    expect(generateEventOgDescription(eventLinkPreview(storedEvent({ type: 'social' }), 'abc'))).toBe('24.01.2027')
    const memberView: EventDetail = {
      ...storedEvent({ type: 'social', description: null }), id: 'abc', ladvData: null, locationAddress: null, locationMapsUrl: null, registrations: [], createdByName: null,
    }
    expect(generateEventOgDescription(memberView)).toBe('24.01.2027')
  })
})
