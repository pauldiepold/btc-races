import { describe, expect, it } from 'vitest'
import type { RegistrationStatus } from '~~/shared/utils/registration/registration'
import { registrationListView } from '~~/shared/utils/registration/registration-list'

const ME = 1

function reg(userId: number, status: RegistrationStatus, pairs: [string, string][] = []) {
  return { userId, status, wishDisciplines: pairs.map(([discipline, ageClass]) => ({ discipline, ageClass })) }
}

type Input = Parameters<typeof registrationListView>[0]
function view(input: Partial<Input> & Pick<Input, 'registrations'>) {
  const result = registrationListView({ eventType: 'ladv', ownUserId: ME, status: null, ...input })
  return { ...result, visible: result.visible.map(r => r.userId) }
}

describe('registrationListView', () => {
  describe('tabs', () => {
    const tabs = (input: Parameters<typeof view>[0]) => view(input).tabs.map(t => `${t.label} ${t.count}`)

    it('has one tab with a count per status of the event type', () => {
      expect(tabs({ registrations: [reg(1, 'registered'), reg(2, 'registered'), reg(3, 'canceled')] }))
        .toEqual(['Angemeldet 2', 'Abgemeldet 1'])
      expect(tabs({ eventType: 'competition', registrations: [reg(2, 'maybe')] }))
        .toEqual(['Angemeldet 0', 'Vielleicht 1', 'Nein 0'])
      expect(tabs({ eventType: 'training', registrations: [reg(1, 'yes'), reg(2, 'no')] }))
        .toEqual(['Ja 1', 'Vielleicht 0', 'Nein 1'])
    })

    it('starts with the first tab that has anyone in it', () => {
      expect(view({ registrations: [reg(1, 'registered'), reg(2, 'canceled')] }).status).toBe('registered')
      expect(view({ eventType: 'training', registrations: [reg(2, 'no')] }).status).toBe('no')
      expect(view({ registrations: [] }).status).toBe('registered')
    })

    it('stays on the chosen tab, even when it runs empty', () => {
      const { status, visible } = view({ status: 'canceled', registrations: [reg(1, 'registered')] })
      expect(status).toBe('canceled')
      expect(visible).toEqual([])
    })
  })

  describe('people', () => {
    it('shows the people of the tab, the member first and the others in their order', () => {
      const registrations = [reg(5, 'registered'), reg(3, 'canceled'), reg(4, 'registered'), reg(ME, 'registered')]
      expect(view({ registrations }).visible).toEqual([ME, 5, 4])
      expect(view({ registrations, status: 'canceled' }).visible).toEqual([3])
    })
  })

  describe('filters', () => {
    const registrations = [
      reg(2, 'registered', [['L100', 'M']]),
      reg(3, 'registered', [['L200', 'W'], ['L100', 'W']]),
      reg(4, 'canceled', [['TWEI', 'M']]),
    ]

    it('offers a filter from two different values on, taken from the open tab', () => {
      expect(view({ registrations }).filters).toEqual({ disciplines: ['L100', 'L200'], ageClasses: ['M', 'W'] })
      expect(view({ registrations, status: 'canceled' }).filters).toEqual({ disciplines: [], ageClasses: [] })
    })

    it('narrows the list by discipline and age class', () => {
      expect(view({ registrations, discipline: 'L200' }).visible).toEqual([3])
      expect(view({ registrations, discipline: 'L100' }).visible).toEqual([2, 3])
      expect(view({ registrations, discipline: 'L100', ageClass: 'M' }).visible).toEqual([2])
    })

    it('counts everyone in the tabs, whatever the filter', () => {
      expect(view({ registrations, discipline: 'L200' }).tabs[0]!.count).toBe(2)
    })

    it('drops a filter whose value or whole selection is gone', () => {
      const three = [...registrations, reg(5, 'registered', [['L800', 'M']])]
      expect(view({ registrations: three, discipline: 'L800' })).toMatchObject({ discipline: 'L800', visible: [5] })
      // L800 abgemeldet: L100 und L200 stehen weiter zur Wahl
      expect(view({ registrations, discipline: 'L800' })).toMatchObject({ discipline: undefined, visible: [2, 3] })
      // Nur noch eine Altersklasse: Der Filter ist nicht mehr zu sehen, also wirkt er auch nicht
      const oneAgeClass = [reg(2, 'registered', [['L100', 'M']]), reg(3, 'registered', [])]
      expect(view({ registrations: oneAgeClass, ageClass: 'M' })).toMatchObject({ ageClass: undefined, visible: [2, 3] })
    })
  })
})
