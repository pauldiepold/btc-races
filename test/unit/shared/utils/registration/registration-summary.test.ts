import { describe, expect, it } from 'vitest'
import type { RegistrationStatus } from '~~/shared/utils/registration/registration'
import { guestRegistrationSummary, registrationSummary } from '~~/shared/utils/registration/registration-summary'

// 11. Mai 2026, 12 Uhr in Berlin
const now = new Date('2026-05-11T10:00:00Z')
const ME = 0

const ladvEvent = { type: 'ladv', date: '2026-05-30', endDate: null, cancelledAt: null } as const
const selfReport = { ...ladvEvent, type: 'competition' } as const
const training = { ...ladvEvent, type: 'training' } as const
const past = { date: '2026-05-10' }
const cancelled = { cancelledAt: '2026-05-01T10:00:00Z' }

type Event = Parameters<typeof registrationSummary>[0]['event']

let nextId = 1
function person(firstName: string | null, status: RegistrationStatus = 'registered', userId = nextId++) {
  return { userId, firstName, lastName: 'Beispiel' as string | null, status }
}
const people = (count: number, status: RegistrationStatus) =>
  Array.from({ length: count }, (_, i) => person(`Person${i + 1}`, status))

/** Zahl und Text, wie sie sich zusammen lesen. */
const asLine = ({ count, title }: { count: number | null, title: string }) => count === null ? title : `${count} ${title}`

function summary(event: Event, registrations: ReturnType<typeof person>[]) {
  const result = registrationSummary({ event, registrations, ownUserId: ME, now })
  return [asLine(result), result.description]
}

describe('registrationSummary', () => {
  it('keeps the number of people coming apart from the text', () => {
    const count = (event: Event, registrations: ReturnType<typeof person>[]) =>
      registrationSummary({ event, registrations, ownUserId: ME, now })
    expect(count(training, [...people(8, 'yes'), ...people(3, 'maybe')])).toMatchObject({ count: 8, title: 'angemeldet' })
    expect(count({ ...training, ...past }, people(8, 'yes'))).toMatchObject({ count: 8, title: 'waren angemeldet' })
    expect(count(training, people(3, 'maybe'))).toMatchObject({ count: null, title: 'Noch niemand angemeldet' })
    expect(count(training, [])).toMatchObject({ count: null, title: 'Noch keine Anmeldungen' })
  })

  describe('names', () => {
    it('names everyone as long as there are at most three people', () => {
      const [alex, kim, robin] = [person('Alex'), person('Kim'), person('Robin')]
      expect(summary(ladvEvent, [alex])).toEqual(['1 angemeldet', 'Alex'])
      expect(summary(ladvEvent, [alex, kim])).toEqual(['2 angemeldet', 'Alex und Kim'])
      expect(summary(ladvEvent, [alex, kim, robin])).toEqual(['3 angemeldet', 'Alex, Kim und Robin'])
    })

    it('names two people and counts the rest from four on', () => {
      const pair = [person('Alex'), person('Kim')]
      expect(summary(ladvEvent, [...pair, ...people(2, 'registered')]))
        .toEqual(['4 angemeldet', 'Alex, Kim und 2 weitere'])
      expect(summary(ladvEvent, [...pair, ...people(12, 'registered')]))
        .toEqual(['14 angemeldet', 'Alex, Kim und 12 weitere'])
    })

    it('puts the member first as „Du“', () => {
      const me = person('Toni', 'registered', ME)
      const [alex, kim] = [person('Alex'), person('Kim')]
      expect(summary(ladvEvent, [me])).toEqual(['1 angemeldet', 'Du'])
      expect(summary(ladvEvent, [alex, me])).toEqual(['2 angemeldet', 'Du und Alex'])
      expect(summary(ladvEvent, [alex, kim, me])).toEqual(['3 angemeldet', 'Du, Alex und Kim'])
      expect(summary(ladvEvent, [alex, kim, ...people(11, 'registered'), me]))
        .toEqual(['14 angemeldet', 'Du, Alex und 12 weitere'])
    })

    it('leaves out people who are not coming, including the member', () => {
      expect(summary(ladvEvent, [person('Toni', 'canceled', ME), person('Kim', 'canceled'), person('Alex')]))
        .toEqual(['1 angemeldet', 'Alex'])
    })

    it('copes with missing first names', () => {
      expect(summary(ladvEvent, [person(null)])).toEqual(['1 angemeldet', 'Beispiel'])
      expect(summary(ladvEvent, [{ ...person(null), lastName: null }])).toEqual(['1 angemeldet', 'Unbekannt'])
    })
  })

  describe('avatars', () => {
    it('shows up to three people who are coming, the member first', () => {
      const me = person('Toni', 'yes', ME)
      const [alex, kim, robin] = [person('Alex', 'yes'), person('Kim', 'yes'), person('Robin', 'yes')]
      const registrations = [person('Mika', 'no'), alex, kim, robin, me]
      expect(registrationSummary({ event: training, registrations, ownUserId: ME, now }).people).toEqual([me, alex, kim])
    })
  })

  describe('direct answers', () => {
    it('shows the other answers instead of names', () => {
      expect(summary(training, [...people(8, 'yes'), ...people(3, 'maybe'), ...people(2, 'no')]))
        .toEqual(['8 angemeldet', '3 vielleicht, 2 nein'])
      expect(summary(selfReport, [...people(8, 'registered'), ...people(3, 'maybe'), ...people(2, 'no')]))
        .toEqual(['8 angemeldet', '3 vielleicht, 2 nein'])
    })

    it('leaves out an answer nobody gave', () => {
      expect(summary(training, [...people(8, 'yes'), ...people(1, 'maybe')])).toEqual(['8 angemeldet', '1 vielleicht'])
      expect(summary(training, [...people(8, 'yes'), ...people(2, 'no')])).toEqual(['8 angemeldet', '2 nein'])
    })

    it('falls back to names when nobody answered otherwise', () => {
      expect(summary(training, [person('Alex', 'yes'), person('Toni', 'yes', ME)]))
        .toEqual(['2 angemeldet', 'Du und Alex'])
    })
  })

  describe('nobody', () => {
    it('says so when there are no registrations', () => {
      expect(summary(ladvEvent, [])).toEqual(['Noch keine Anmeldungen', null])
      expect(summary({ ...training, ...past }, [])).toEqual(['Keine Anmeldungen', null])
      expect(summary({ ...training, ...cancelled }, [])).toEqual(['Keine Anmeldungen', null])
    })

    it('still shows the other answers when nobody is coming', () => {
      expect(summary(training, people(3, 'maybe'))).toEqual(['Noch niemand angemeldet', '3 vielleicht'])
      expect(summary({ ...training, ...past }, people(2, 'no'))).toEqual(['Niemand war angemeldet', '2 nein'])
      expect(summary(ladvEvent, people(1, 'canceled'))).toEqual(['Noch niemand angemeldet', '1 abgemeldet'])
    })
  })

  describe('past and cancelled events', () => {
    it('speaks in the past tense', () => {
      const twelve = [person('Alex'), person('Kim'), ...people(10, 'registered')]
      for (const closed of [past, cancelled]) {
        expect(summary({ ...ladvEvent, ...closed }, twelve)).toEqual(['12 waren angemeldet', 'Alex, Kim und 10 weitere'])
        expect(summary({ ...ladvEvent, ...closed }, [person('Alex')])).toEqual(['1 war angemeldet', 'Alex'])
      }
    })

    it('keeps the present tense on the day of the event', () => {
      expect(summary({ ...ladvEvent, date: '2026-05-11' }, [person('Alex')])[0]).toBe('1 angemeldet')
    })
  })
})

describe('guestRegistrationSummary', () => {
  const guest = (event: Event, counts: Partial<Record<RegistrationStatus, number>>) => {
    const result = guestRegistrationSummary({ event, counts, now })
    return [asLine(result), result.description]
  }

  it('shows the number and points to the login', () => {
    expect(guest(ladvEvent, { registered: 14, canceled: 2 }))
      .toEqual(['14 angemeldet', 'Namen und Kommentare nach dem Einloggen'])
    expect(guest({ ...ladvEvent, ...past }, { registered: 12 }))
      .toEqual(['12 waren angemeldet', 'Namen und Kommentare nach dem Einloggen'])
  })

  it('shows the other answers as well', () => {
    expect(guest(selfReport, { registered: 8, maybe: 3, no: 2 }))
      .toEqual(['8 angemeldet', '3 vielleicht, 2 nein · Namen und Kommentare nach dem Einloggen'])
  })

  it('promises no names when there are none', () => {
    expect(guest(ladvEvent, {})).toEqual(['Noch keine Anmeldungen', 'Kommentare nach dem Einloggen'])
  })
})
