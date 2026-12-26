import { describe, it, expect } from 'vitest'
import { eventTypeCapabilities, getEventTypesOf, getEventTypesWith, getPublicEventTypes, getValidInitialStatuses } from '../../../../../../shared/utils/event/event-types/capabilities'
import type { EventType } from '../../../../../../shared/utils/registration/registration'

const allTypes = Object.keys(eventTypeCapabilities) as EventType[]

describe('eventTypeCapabilities — Invarianten', () => {
  it.each(allTypes)('%s: enforcesDeadline impliziert showsRegistrationDeadline', (type) => {
    const c = eventTypeCapabilities[type]
    if (c.enforcesDeadline) expect(c.showsRegistrationDeadline).toBe(true)
  })
})

describe('eventTypeCapabilities — Status-Konsistenz', () => {
  it('ladv: nur registered (Coach-Commitment, kein Nein initial)', () => {
    expect(getValidInitialStatuses('ladv')).toEqual(['registered'])
  })

  it.each(['competition', 'ladv_external'] as EventType[])('%s: registered, maybe und no initial möglich (Tracking)', (type) => {
    expect(getValidInitialStatuses(type).sort()).toEqual(['maybe', 'no', 'registered'])
  })

  it.each(['training', 'social'] as EventType[])('%s: yes, maybe und no initial möglich', (type) => {
    expect(getValidInitialStatuses(type).sort()).toEqual(['maybe', 'no', 'yes'])
  })
})

describe('getPublicEventTypes', () => {
  it('liefert nur Typen mit isPubliclyVisible === true', () => {
    const publicTypes = getPublicEventTypes()
    for (const t of publicTypes) {
      expect(eventTypeCapabilities[t].isPubliclyVisible).toBe(true)
    }
    for (const t of allTypes) {
      if (!eventTypeCapabilities[t].isPubliclyVisible) {
        expect(publicTypes).not.toContain(t)
      }
    }
  })

  it('enthält ladv, ladv_external und competition (Snapshot)', () => {
    expect(getPublicEventTypes().sort()).toEqual(['competition', 'ladv', 'ladv_external'])
  })
})

describe('getEventTypesWith', () => {
  it('liefert nur Typen mit gesetzter Capability', () => {
    for (const t of getEventTypesWith('hasLadvStandManagement')) {
      expect(eventTypeCapabilities[t].hasLadvStandManagement).toBe(true)
    }
  })

  it('hasLadvStandManagement ergibt nur ladv (Snapshot)', () => {
    expect(getEventTypesWith('hasLadvStandManagement')).toEqual(['ladv'])
  })
})

describe('getEventTypesOf', () => {
  it('lists all event types of a category', () => {
    expect(getEventTypesOf('competition').sort()).toEqual(['competition', 'ladv', 'ladv_external'])
    expect(getEventTypesOf('training')).toEqual(['training'])
    expect(getEventTypesOf('social')).toEqual(['social'])
  })
})
