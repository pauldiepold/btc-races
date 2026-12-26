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
      expect(decideRegisterNotifications(SELF, 1, false, [D1])).toEqual([])
    })
  })

  describe('admin', () => {
    it('setLadvStand=true mit Disziplinen → ladv_registered', () => {
      expect(decideRegisterNotifications(ADMIN, 1, true, [D1])).toEqual([
        { type: 'ladv_registered', userId: 1, disciplines: [D1] },
      ])
    })

    it('setLadvStand=true ohne Disziplinen → admin_registered_member', () => {
      expect(decideRegisterNotifications(ADMIN, 1, true, [])).toEqual([
        { type: 'admin_registered_member', userId: 1, disciplines: [] },
      ])
    })

    it('setLadvStand=false → admin_registered_member', () => {
      expect(decideRegisterNotifications(ADMIN, 1, false, [D1])).toEqual([
        { type: 'admin_registered_member', userId: 1, disciplines: [D1] },
      ])
    })
  })
})

describe('decideStatusChangeNotifications', () => {
  it('self → []', () => {
    expect(decideStatusChangeNotifications(SELF, { userId: 1 })).toEqual([])
  })

  it('admin → admin_changed_member_registration', () => {
    expect(decideStatusChangeNotifications(ADMIN, { userId: 1 })).toEqual([
      { type: 'admin_changed_member_registration', userId: 1 },
    ])
  })
})
