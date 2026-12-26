import { describe, expect, it } from 'vitest'
import { formatEventDay, formatEventSchedule, generateEventOgDescription, isEventPublicDetail } from '../../../../../shared/utils/event/events'
import type { EventDetail, EventPublicDetail } from '../../../../../shared/types/events'

function baseEventFields() {
  return {
    id: 'evt-1',
    type: 'competition' as const,
    name: 'Test Event',
    date: '2025-06-15',
    endDate: null as string | null,
    startTime: null as string | null,
    duration: null as number | null,
    location: 'Berlin',
    locationAddress: null as string | null,
    locationMapsUrl: null as string | null,
    description: null as string | null,
    registrationDeadline: null as string | null,
    announcementLink: null as string | null,
    cancelledAt: null as Date | null,
    cancelReason: null as string | null,
    raceType: null as 'track' | 'road' | 'trail' | null,
    championshipType: null as 'none' | 'bbm' | 'ndm' | 'dm' | null,
    isWrc: 0 as 0 | 1,
    priority: null as 'A' | 'B' | 'C' | null,
    ladvId: null as number | null,
    ladvLastSync: null as Date | null,
    createdBy: null as number | null,
    createdAt: new Date('2025-01-01'),
    updatedAt: new Date('2025-01-01'),
  }
}

describe('isEventPublicDetail', () => {
  it('returns true for EventPublicDetail (registrationCounts)', () => {
    const e: EventPublicDetail = {
      ...baseEventFields(),
      ladvData: null,
      registrationCounts: { registered: 3 },
    }
    expect(isEventPublicDetail(e)).toBe(true)
  })

  it('returns false for EventDetail (registrations array)', () => {
    const e: EventDetail = {
      ...baseEventFields(),
      ladvData: null,
      registrations: [],
      createdByName: null,
    }
    expect(isEventPublicDetail(e)).toBe(false)
  })
})

describe('generateEventOgDescription', () => {
  it('formats date, location and excerpt', () => {
    const e: EventDetail = {
      ...baseEventFields(),
      date: '2025-06-15',
      location: 'Berlin',
      description: 'Kurzer Teaser fürs Event.',
      ladvData: null,
      registrations: [],
      createdByName: null,
    }
    expect(generateEventOgDescription(e)).toMatch(/15\.06\.2025/)
    expect(generateEventOgDescription(e)).toContain('Berlin')
    expect(generateEventOgDescription(e)).toContain('Kurzer Teaser')
  })

  it('names the period of a multi-day event', () => {
    const e = { ...baseEventFields(), date: '2025-06-15', endDate: '2025-06-18', ladvData: null, registrationCounts: {} } as EventPublicDetail
    expect(generateEventOgDescription(e)).toBe('15.–18. Juni 2025 · Berlin')
  })

  it('uses combined location string as-is (sportstaette is already merged at import)', () => {
    const e: EventPublicDetail = {
      ...baseEventFields(),
      location: 'Stadion XY · Berlin',
      ladvData: null,
      registrationCounts: {},
    }
    const s = generateEventOgDescription(e)
    expect(s).toContain('Stadion XY · Berlin')
  })

  it('handles null date, location and description with name fallback', () => {
    const e: EventDetail = {
      ...baseEventFields(),
      name: 'Nur der Name',
      date: null,
      location: null,
      description: null,
      ladvData: null,
      registrations: [],
      createdByName: null,
    }
    expect(generateEventOgDescription(e)).toBe('Nur der Name')
  })

  it('uses generic fallback when name would be empty and other fields null', () => {
    const e: EventDetail = {
      ...baseEventFields(),
      name: '   ',
      date: null,
      location: null,
      description: null,
      ladvData: null,
      registrations: [],
      createdByName: null,
    }
    expect(generateEventOgDescription(e)).toBe('Wettkampf – Berlin Track Club')
  })

  it('truncates long description', () => {
    const long = 'x'.repeat(200)
    const e: EventDetail = {
      ...baseEventFields(),
      date: null,
      location: null,
      description: long,
      ladvData: null,
      registrations: [],
      createdByName: null,
    }
    const s = generateEventOgDescription(e)
    expect(s.length).toBeLessThanOrEqual(160)
    expect(s.endsWith('…')).toBe(true)
  })
})

describe('formatEventDay', () => {
  it('shows weekday, day, month and year of a calendar date', () => {
    expect(formatEventDay('2026-05-16')).toBe('Sa, 16. Mai 2026')
  })

  it('shows the Berlin day of a timestamp', () => {
    // 00:30 Berlin am 8. Mai (CEST), in UTC noch der 7. Mai
    expect(formatEventDay('2026-05-07T22:30:00.000Z')).toBe('Fr, 8. Mai 2026')
    expect(formatEventDay(new Date('2026-05-07T22:30:00Z'))).toBe('Fr, 8. Mai 2026')
  })

  it('is empty without a valid date', () => {
    expect(formatEventDay(null)).toBeNull()
    expect(formatEventDay('demnächst')).toBeNull()
  })
})

describe('formatEventSchedule', () => {
  const day = { date: '2026-05-16', endDate: null, startTime: null, duration: null }

  it('shows only the day without a start time', () => {
    expect(formatEventSchedule(day)).toBe('Sa, 16. Mai 2026')
  })

  it('adds the start time', () => {
    expect(formatEventSchedule({ ...day, startTime: '17:30' })).toBe('Sa, 16. Mai 2026, 17:30 Uhr')
  })

  it('shows start and end when the duration is known', () => {
    expect(formatEventSchedule({ ...day, startTime: '17:30', duration: 95 })).toBe('Sa, 16. Mai 2026, 17:30–19:05 Uhr')
  })

  it('wraps an end time after midnight', () => {
    expect(formatEventSchedule({ ...day, startTime: '22:00', duration: 180 })).toBe('Sa, 16. Mai 2026, 22:00–01:00 Uhr')
  })

  it('shows the duration when the start time is missing', () => {
    expect(formatEventSchedule({ ...day, duration: 150 })).toBe('Sa, 16. Mai 2026, Dauer 2 Std. 30 Min.')
    expect(formatEventSchedule({ ...day, duration: 120 })).toBe('Sa, 16. Mai 2026, Dauer 2 Std.')
    expect(formatEventSchedule({ ...day, duration: 45 })).toBe('Sa, 16. Mai 2026, Dauer 45 Min.')
  })

  it('shows the period of a multi-day event', () => {
    expect(formatEventSchedule({ ...day, endDate: '2026-05-20' })).toBe('16.–20. Mai 2026')
    expect(formatEventSchedule({ ...day, date: '2026-12-30', endDate: '2027-01-02' })).toBe('30. Dez. 2026 – 2. Jan. 2027')
  })

  it('is empty without a date', () => {
    expect(formatEventSchedule({ date: null, endDate: null, startTime: '17:30', duration: 60 })).toBeNull()
  })
})
