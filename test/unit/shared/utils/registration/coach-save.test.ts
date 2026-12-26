import { describe, expect, it } from 'vitest'
import { coachSaveNotice } from '~~/shared/utils/registration/coach-save'

const D100 = { discipline: '100', ageClass: 'M30' }
const D200 = { discipline: '200', ageClass: 'M30' }

const reported = { status: 'registered', ladvDisciplines: [D100, D200] } as const
const unreported = { status: 'registered', ladvDisciplines: null } as const

describe('coachSaveNotice', () => {
  it('announces a changed LADV entry', () => {
    expect(coachSaveNotice(unreported, { status: 'registered', disciplines: [D100] })).toBe('ladv_registered')
    expect(coachSaveNotice(reported, { status: 'registered', disciplines: [D100] })).toBe('ladv_registered')
    expect(coachSaveNotice(reported, { status: 'registered', disciplines: [D100, { ...D200, ageClass: 'M' }] })).toBe('ladv_registered')
  })

  it('announces a withdrawn LADV entry, also when the status changes with it', () => {
    expect(coachSaveNotice(reported, { status: 'canceled' })).toBe('ladv_canceled')
    expect(coachSaveNotice({ ...reported, status: 'canceled' }, { status: 'canceled' })).toBe('ladv_canceled')
  })

  it('says nothing when nothing changes, whatever the order of the disciplines', () => {
    expect(coachSaveNotice(reported, { status: 'registered', disciplines: [D200, D100] })).toBeNull()
  })

  it('does not take nothing reported for a change', () => {
    const canceled = { status: 'canceled' } as const
    expect(coachSaveNotice({ ...canceled, ladvDisciplines: null }, { status: 'canceled' })).toBeNull()
    expect(coachSaveNotice({ ...canceled, ladvDisciplines: [] }, { status: 'canceled' })).toBeNull()
  })

  it('announces a mere status change', () => {
    expect(coachSaveNotice(unreported, { status: 'canceled' })).toBe('admin_changed_member_registration')
    expect(coachSaveNotice({ ...reported, status: 'canceled' }, { status: 'registered', disciplines: [D100, D200] }))
      .toBe('admin_changed_member_registration')
  })
})
