import { describe, expect, it } from 'vitest'
import { registrationBarState } from '~~/shared/utils/registration/registration-bar'

// 11. Mai 2026, 12 Uhr in Berlin
const now = new Date('2026-05-11T10:00:00Z')

const ladvEvent = {
  type: 'ladv',
  date: '2026-05-30',
  endDate: null,
  cancelledAt: null,
  registrationDeadline: '2026-05-16',
} as const
const expired = { ...ladvEvent, registrationDeadline: '2026-05-10' } as const
const selfReport = { ...ladvEvent, type: 'competition' } as const
const training = { type: 'training', date: '2026-05-30', endDate: null, cancelledAt: null, registrationDeadline: null } as const

const member = { hasLadvStartpass: true }
const withoutStartpass = { hasLadvStartpass: false }

const registered = {
  status: 'registered',
  wishDisciplines: [{ discipline: 'L800', ageClass: 'M' }, { discipline: 'L1K5', ageClass: 'M' }],
} as const
const canceled = { status: 'canceled', wishDisciplines: [] } as const

type Input = Parameters<typeof registrationBarState>[0]

function state(input: Partial<Input>) {
  return registrationBarState({ event: ladvEvent, registration: null, user: member, now, ...input })
}

describe('registrationBarState', () => {
  describe('loading and hidden', () => {
    it('shows a placeholder while the event is loading, even for guests', () => {
      expect(state({ event: null })).toEqual({ kind: 'loading' })
      expect(state({ event: null, user: null })).toEqual({ kind: 'loading' })
    })

    it('is hidden for cancelled and past events, whoever is looking', () => {
      const cancelled = { ...ladvEvent, cancelledAt: '2026-05-01T10:00:00Z' }
      const past = { ...ladvEvent, date: '2026-05-10' }
      for (const event of [cancelled, past, { ...training, date: '2026-05-10' }]) {
        expect(state({ event })).toEqual({ kind: 'hidden' })
        expect(state({ event, user: null })).toEqual({ kind: 'hidden' })
        expect(state({ event, registration: registered })).toEqual({ kind: 'hidden' })
      }
    })

    it('stays until the end of the event day in Berlin time', () => {
      const event = { ...training, date: '2026-05-11' }
      expect(state({ event, now: new Date('2026-05-11T21:59:00Z') }).kind).toBe('answer')
      expect(state({ event, now: new Date('2026-05-11T22:01:00Z') }).kind).toBe('hidden')
    })
  })

  describe('guests', () => {
    const guest = { user: null, registration: null }

    it('invites guests to log in and names the running deadline', () => {
      expect(state(guest)).toEqual({
        kind: 'guest', text: 'Meldeschluss in 5 Tagen', urgent: false, action: 'login',
      })
    })

    it('tells guests when an enforced deadline has passed, but keeps the login', () => {
      expect(state({ ...guest, event: expired })).toEqual({
        kind: 'guest-expired', text: 'Meldefrist abgelaufen', urgent: false, action: 'login',
      })
    })

    it('has a plain invitation without a running deadline', () => {
      const invitation = {
        kind: 'guest', text: 'Einloggen, um dich anzumelden', urgent: false, action: 'login',
      }
      expect(state({ ...guest, event: { ...ladvEvent, registrationDeadline: null } })).toEqual(invitation)
      expect(state({ ...guest, event: { ...selfReport, registrationDeadline: '2026-05-10' } })).toEqual(invitation)
      expect(state({ ...guest, event: training })).toEqual(invitation)
    })
  })

  describe('direct answer', () => {
    it('asks for training and social and offers three open answers', () => {
      for (const type of ['training', 'social'] as const) {
        expect(state({ event: { ...training, type } })).toEqual({
          kind: 'answer',
          question: 'Dabei?',
          answers: [
            { status: 'yes', label: 'Ja', selected: false },
            { status: 'maybe', label: 'Vielleicht', selected: false },
            { status: 'no', label: 'Nein', selected: false },
          ],
        })
      }
    })

    it('needs no question for competitions with self-reporting', () => {
      for (const type of ['competition', 'ladv_external'] as const) {
        expect(state({ event: { ...selfReport, type } })).toEqual({
          kind: 'answer',
          question: null,
          answers: [
            { status: 'registered', label: 'Anmelden', selected: false },
            { status: 'maybe', label: 'Vielleicht', selected: false },
            { status: 'no', label: 'Nein', selected: false },
          ],
        })
      }
    })

    it('marks the chosen answer and says "Angemeldet" as status', () => {
      expect(state({ event: selfReport, registration: registered })).toMatchObject({
        answers: [
          { status: 'registered', label: 'Angemeldet', selected: true },
          { status: 'maybe', selected: false },
          { status: 'no', selected: false },
        ],
      })
      expect(state({ event: training, registration: { status: 'maybe', wishDisciplines: [] } })).toMatchObject({
        answers: [{ selected: false }, { label: 'Vielleicht', selected: true }, { selected: false }],
      })
    })

    it('stays open after the deadline and without a LADV Startpass', () => {
      const event = { ...selfReport, registrationDeadline: '2026-05-10' }
      expect(state({ event, user: withoutStartpass }).kind).toBe('answer')
    })
  })

  describe('registration with wish disciplines', () => {
    it('shows one or two disciplines by name, in canonical order', () => {
      const editable = { kind: 'registered', text: 'Angemeldet', action: 'edit' }
      const [first, second] = registered.wishDisciplines
      expect(state({ registration: { ...registered, wishDisciplines: [first] } }))
        .toEqual({ ...editable, detail: '800 m' })
      expect(state({ registration: { ...registered, wishDisciplines: [second, first] } }))
        .toEqual({ ...editable, detail: '800 m, 1.500 m' })
    })

    it('counts the disciplines from three on', () => {
      const wishDisciplines = [...registered.wishDisciplines, { discipline: 'L5K0', ageClass: 'M' }]
      expect(state({ registration: { ...registered, wishDisciplines } })).toMatchObject({ detail: '3 Disziplinen' })
    })

    it('gets by without disciplines', () => {
      expect(state({ registration: { ...registered, wishDisciplines: [] } })).toMatchObject({ text: 'Angemeldet', detail: null })
    })

    it('keeps "Ändern" after the deadline and without a Startpass', () => {
      expect(state({ event: expired, registration: registered, user: withoutStartpass }))
        .toMatchObject({ kind: 'registered', action: 'edit' })
    })

    it('offers registering again until the deadline', () => {
      expect(state({ registration: canceled })).toEqual({
        kind: 'canceled', text: 'Abgemeldet', detail: null, action: 'register-again',
      })
    })

    it('has nothing left to do after cancelling once the deadline has passed', () => {
      expect(state({ event: expired, registration: canceled, user: withoutStartpass })).toEqual({
        kind: 'canceled-expired', text: 'Abgemeldet', detail: 'Frist abgelaufen', action: null,
      })
    })

    it('names the passed deadline before a missing Startpass', () => {
      expect(state({ event: expired, user: withoutStartpass })).toEqual({
        kind: 'expired', text: 'Meldefrist abgelaufen', detail: null, action: null,
      })
    })

    it('names a missing Startpass before the offer to register, also after cancelling', () => {
      const noStartpass = {
        kind: 'no-startpass', text: 'Kein LADV-Startpass', detail: 'Wende dich an den Vorstand', action: null,
      }
      expect(state({ user: withoutStartpass })).toEqual(noStartpass)
      expect(state({ user: withoutStartpass, registration: canceled })).toEqual(noStartpass)
    })

    it('counts down to the deadline and turns urgent on the last two days, in Berlin time', () => {
      const event = { ...ladvEvent, registrationDeadline: '2026-05-12' }
      const at = (iso: string) => state({ event, now: new Date(iso) })

      expect(at('2026-05-10T21:59:00Z')).toEqual({ kind: 'open', text: 'Meldeschluss in 2 Tagen', urgent: false, action: 'register' })
      expect(at('2026-05-10T22:01:00Z')).toEqual({ kind: 'open', text: 'Meldeschluss morgen', urgent: true, action: 'register' })
      expect(at('2026-05-12T21:59:00Z')).toEqual({ kind: 'open', text: 'Meldeschluss heute', urgent: true, action: 'register' })
      expect(at('2026-05-12T22:01:00Z')).toMatchObject({ kind: 'expired' })
    })

    it('stays open without a deadline', () => {
      expect(state({ event: { ...ladvEvent, registrationDeadline: null } })).toEqual({
        kind: 'open', text: 'Noch nicht angemeldet', urgent: false, action: 'register',
      })
    })
  })
})
