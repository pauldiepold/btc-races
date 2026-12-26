import { describe, it, expect } from 'vitest'
import {
  decideRegisterNotifications,
  decideStatusChangeNotifications,
} from '../../../../server/registration/notifications'
import type { RegistrationDisciplinePair } from '../../../../shared/types/db'
import { adminActor, selfActor } from '../../../helpers/registration-actors'

const SELF = selfActor(1, true)
const ADMIN = adminActor(99)
const D1: RegistrationDisciplinePair = { discipline: '100', ageClass: 'M' }

describe('decideRegisterNotifications', () => {
  describe('self', () => {
    it('→ []', () => {
      expect(decideRegisterNotifications(SELF, 1, false, [D1], 'registered')).toEqual([])
    })
  })

  describe('admin', () => {
    it('setLadvStand=true mit Disziplinen → ladv_registered', () => {
      expect(decideRegisterNotifications(ADMIN, 1, true, [D1], 'registered')).toEqual([
        { type: 'ladv_registered', coachAction: 'registered_and_reported', userId: 1, disciplines: [D1] },
      ])
    })

    it('setLadvStand=true ohne Disziplinen → admin_registered_member', () => {
      expect(decideRegisterNotifications(ADMIN, 1, true, [], 'registered')).toEqual([
        { type: 'admin_registered_member', coachAction: 'registered', userId: 1, disciplines: [] },
      ])
    })

    it('setLadvStand=false → admin_registered_member', () => {
      expect(decideRegisterNotifications(ADMIN, 1, false, [D1], 'registered')).toEqual([
        { type: 'admin_registered_member', coachAction: 'registered', userId: 1, disciplines: [D1] },
      ])
    })

    it.each([['yes', 'registered'], ['maybe', 'maybe'], ['no', 'no']] as const)('with the answer %s → %s', (status, coachAction) => {
      expect(decideRegisterNotifications(ADMIN, 1, false, [], status)).toEqual([
        { type: 'admin_registered_member', coachAction, userId: 1, disciplines: [] },
      ])
    })
  })
})

describe('decideStatusChangeNotifications', () => {
  it('self → []', () => {
    expect(decideStatusChangeNotifications(SELF, { userId: 1, status: 'registered' }, 'canceled')).toEqual([])
  })

  it.each([
    ['canceled', 'registered', 'registered'],
    ['maybe', 'yes', 'registered'],
    ['yes', 'maybe', 'maybe'],
    ['registered', 'canceled', 'canceled'],
    ['yes', 'no', 'canceled'],
    // War nie angemeldet, also auch nicht abgemeldet
    ['maybe', 'no', 'no'],
  ] as const)('admin changes %s to %s → the message says %s', (before, status, coachAction) => {
    expect(decideStatusChangeNotifications(ADMIN, { userId: 1, status: before }, status)).toEqual([
      { type: 'admin_changed_member_registration', coachAction, userId: 1 },
    ])
  })
})
