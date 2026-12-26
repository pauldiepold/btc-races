import { describe, expect, it } from 'vitest'
import { coachSaveNotice } from '~~/shared/utils/registration/coach-save'

const D100 = { discipline: '100', ageClass: 'M30' }
const D200 = { discipline: '200', ageClass: 'M30' }

const COACH = 99
const reported = { userId: 1, status: 'registered', ladvDisciplines: [D100, D200] } as const
const unreported = { userId: 1, status: 'registered', ladvDisciplines: null } as const

describe('coachSaveNotice', () => {
  it('announces a changed LADV entry', () => {
    expect(coachSaveNotice(unreported, { status: 'registered', disciplines: [D100] }, COACH)).toBe('ladv_registered')
    expect(coachSaveNotice(reported, { status: 'registered', disciplines: [D100] }, COACH)).toBe('ladv_registered')
    expect(coachSaveNotice(reported, { status: 'registered', disciplines: [D100, { ...D200, ageClass: 'M' }] }, COACH)).toBe('ladv_registered')
  })

  it('announces a withdrawn LADV entry, also when the status changes with it', () => {
    expect(coachSaveNotice(reported, { status: 'canceled' }, COACH)).toBe('ladv_canceled')
    expect(coachSaveNotice({ ...reported, status: 'canceled' }, { status: 'canceled' }, COACH)).toBe('ladv_canceled')
  })

  it('says nothing when nothing changes, whatever the order of the disciplines', () => {
    expect(coachSaveNotice(reported, { status: 'registered', disciplines: [D200, D100] }, COACH)).toBeNull()
  })

  it('does not take nothing reported for a change', () => {
    const canceled = { userId: 1, status: 'canceled' } as const
    expect(coachSaveNotice({ ...canceled, ladvDisciplines: null }, { status: 'canceled' }, COACH)).toBeNull()
    expect(coachSaveNotice({ ...canceled, ladvDisciplines: [] }, { status: 'canceled' }, COACH)).toBeNull()
  })

  it('announces a mere status change, but not to the coach who made it', () => {
    expect(coachSaveNotice(unreported, { status: 'canceled' }, COACH)).toBe('admin_changed_member_registration')
    expect(coachSaveNotice({ ...reported, status: 'canceled' }, { status: 'registered', disciplines: [D100, D200] }, COACH))
      .toBe('admin_changed_member_registration')
    expect(coachSaveNotice(unreported, { status: 'canceled' }, unreported.userId)).toBeNull()
  })
})
