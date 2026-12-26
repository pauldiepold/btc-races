import { describe, expect, it } from 'vitest'
import { buildDisciplineStatusList, diffLadvRegistration, formatDisciplinePair, getLadvLineState, getLadvRemovals, getRegistrationLadvIndicator, ladvTodo, shouldNotifyAdminsOnWishChange } from '../../../../../shared/utils/ladv/ladv-diff'

describe('diffLadvRegistration', () => {
  it('returns empty diff for identical sets', () => {
    const wish = [{ discipline: 'S5K', ageClass: 'M35' }]
    const ladv = [{ discipline: 'S5K', ageClass: 'M35' }]

    expect(diffLadvRegistration(wish, ladv)).toEqual([])
  })

  it('returns add when discipline exists only in wish', () => {
    const wish = [{ discipline: 'S5K', ageClass: 'M35' }]

    expect(diffLadvRegistration(wish, [])).toEqual([
      { type: 'add', discipline: 'S5K', ageClass: 'M35' },
    ])
  })

  it('returns remove when discipline exists only in ladv', () => {
    const ladv = [{ discipline: 'S10K', ageClass: 'W40' }]

    expect(diffLadvRegistration([], ladv)).toEqual([
      { type: 'remove', discipline: 'S10K', ageClass: 'W40' },
    ])
  })

  it('returns update when discipline matches but age class differs', () => {
    const wish = [{ discipline: 'S5K', ageClass: 'M40' }]
    const ladv = [{ discipline: 'S5K', ageClass: 'M35' }]

    expect(diffLadvRegistration(wish, ladv)).toEqual([
      { type: 'update', discipline: 'S5K', ageClass: 'M40', previousAgeClass: 'M35' },
    ])
  })

  it('returns mixed add, remove and update entries in stable order', () => {
    const wish = [
      { discipline: 'L800', ageClass: 'WU20' },
      { discipline: 'S10K', ageClass: 'M40' },
    ]
    const ladv = [
      { discipline: 'L800', ageClass: 'WU18' },
      { discipline: 'S5K', ageClass: 'W35' },
    ]

    expect(diffLadvRegistration(wish, ladv)).toEqual([
      { type: 'update', discipline: 'L800', ageClass: 'WU20', previousAgeClass: 'WU18' },
      { type: 'remove', discipline: 'S5K', ageClass: 'W35' },
      { type: 'add', discipline: 'S10K', ageClass: 'M40' },
    ])
  })

  it('treats null ladv state as no coach entries yet', () => {
    const wish = [
      { discipline: 'S5K', ageClass: 'M35' },
      { discipline: 'S10K', ageClass: 'M35' },
    ]

    expect(diffLadvRegistration(wish, null)).toEqual([
      { type: 'add', discipline: 'S5K', ageClass: 'M35' },
      { type: 'add', discipline: 'S10K', ageClass: 'M35' },
    ])
  })

  it('treats empty ladv array same as null for diffing', () => {
    const wish = [{ discipline: 'S5K', ageClass: 'M35' }]

    expect(diffLadvRegistration(wish, [])).toEqual(diffLadvRegistration(wish, null))
  })
})

describe('shouldNotifyAdminsOnWishChange', () => {
  const base = [{ discipline: 'S5K', ageClass: 'M35' }]

  it('returns false when ladv is null (coach has not acted yet)', () => {
    expect(shouldNotifyAdminsOnWishChange(base, [{ discipline: 'S10K', ageClass: 'M35' }], null)).toBe(false)
  })

  it('returns false when new wish matches ladv exactly (diff empty)', () => {
    expect(shouldNotifyAdminsOnWishChange(base, base, base)).toBe(false)
  })

  it('returns false when wish has not changed, even if diff vs ladv is non-empty', () => {
    const ladv = [{ discipline: 'S10K', ageClass: 'M35' }]
    expect(shouldNotifyAdminsOnWishChange(base, base, ladv)).toBe(false)
  })

  it('returns true when wish changed and new wish differs from ladv', () => {
    const ladv = [{ discipline: 'S5K', ageClass: 'M35' }]
    const newWish = [{ discipline: 'S10K', ageClass: 'M35' }]
    expect(shouldNotifyAdminsOnWishChange(base, newWish, ladv)).toBe(true)
  })

  it('returns true when ageClass changes and ladv still has old ageClass', () => {
    const ladv = [{ discipline: 'S5K', ageClass: 'M35' }]
    const newWish = [{ discipline: 'S5K', ageClass: 'M40' }]
    expect(shouldNotifyAdminsOnWishChange(base, newWish, ladv)).toBe(true)
  })

  it('returns true when discipline added and ladv is non-empty', () => {
    const ladv = [{ discipline: 'S5K', ageClass: 'M35' }]
    const newWish = [{ discipline: 'S5K', ageClass: 'M35' }, { discipline: 'S10K', ageClass: 'M35' }]
    expect(shouldNotifyAdminsOnWishChange(base, newWish, ladv)).toBe(true)
  })
})

describe('getLadvLineState', () => {
  it('returns ok when discipline exists in ladv with same age class', () => {
    const ladv = [{ discipline: 'S5K', ageClass: 'M35' }]
    expect(getLadvLineState({ discipline: 'S5K', ageClass: 'M35' }, ladv))
      .toEqual({ type: 'ok' })
  })

  it('returns add when discipline does not exist in ladv', () => {
    const ladv = [{ discipline: 'S5K', ageClass: 'M35' }]
    expect(getLadvLineState({ discipline: 'S10K', ageClass: 'M35' }, ladv))
      .toEqual({ type: 'add' })
  })

  it('returns update with previousAgeClass when ageClass differs', () => {
    const ladv = [{ discipline: 'S5K', ageClass: 'M35' }]
    expect(getLadvLineState({ discipline: 'S5K', ageClass: 'M40' }, ladv))
      .toEqual({ type: 'update', previousAgeClass: 'M35' })
  })

  it('returns initial when ladv is null', () => {
    expect(getLadvLineState({ discipline: 'S5K', ageClass: 'M35' }, null))
      .toEqual({ type: 'initial' })
  })

  it('returns add when ladv is empty array (not initial)', () => {
    expect(getLadvLineState({ discipline: 'S5K', ageClass: 'M35' }, []))
      .toEqual({ type: 'add' })
  })
})

describe('getLadvRemovals', () => {
  it('returns ladv entries that are not in editor', () => {
    const editor = [{ discipline: 'S5K', ageClass: 'M35' }]
    const ladv = [
      { discipline: 'S5K', ageClass: 'M35' },
      { discipline: 'S10K', ageClass: 'M35' },
    ]
    expect(getLadvRemovals(editor, ladv)).toEqual([
      { discipline: 'S10K', ageClass: 'M35' },
    ])
  })

  it('does not include entries present in editor regardless of ageClass', () => {
    const editor = [{ discipline: 'S5K', ageClass: 'M40' }]
    const ladv = [{ discipline: 'S5K', ageClass: 'M35' }]
    expect(getLadvRemovals(editor, ladv)).toEqual([])
  })

  it('returns empty array when ladv is null', () => {
    expect(getLadvRemovals([{ discipline: 'S5K', ageClass: 'M35' }], null))
      .toEqual([])
  })

  it('returns empty array when ladv is empty', () => {
    expect(getLadvRemovals([{ discipline: 'S5K', ageClass: 'M35' }], []))
      .toEqual([])
  })

  it('preserves ladv input order across multiple removals', () => {
    const editor: { discipline: string, ageClass: string }[] = []
    const ladv = [
      { discipline: 'S10K', ageClass: 'M35' },
      { discipline: 'L800', ageClass: 'M35' },
      { discipline: 'S5K', ageClass: 'M35' },
    ]
    expect(getLadvRemovals(editor, ladv)).toEqual(ladv)
  })
})

describe('getRegistrationLadvIndicator', () => {
  const pair = (discipline: string, ageClass: string) => ({ discipline, ageClass })

  it('returns "none" when registered without wish or ladv state', () => {
    expect(getRegistrationLadvIndicator({
      status: 'registered',
      wishDisciplines: [],
      ladvDisciplines: null,
    })).toBe('none')
  })

  it('returns "todo" when registered with wish but no ladv state yet', () => {
    expect(getRegistrationLadvIndicator({
      status: 'registered',
      wishDisciplines: [pair('S5K', 'M35')],
      ladvDisciplines: null,
    })).toBe('todo')
  })

  it('returns "ok" when registered and wish matches ladv exactly', () => {
    expect(getRegistrationLadvIndicator({
      status: 'registered',
      wishDisciplines: [pair('S5K', 'M35')],
      ladvDisciplines: [pair('S5K', 'M35')],
    })).toBe('ok')
  })

  it('returns "todo" when registered and ladv has different age class', () => {
    expect(getRegistrationLadvIndicator({
      status: 'registered',
      wishDisciplines: [pair('S5K', 'M35')],
      ladvDisciplines: [pair('S5K', 'M40')],
    })).toBe('todo')
  })

  it('returns "todo" when canceled but ladv still has entries', () => {
    expect(getRegistrationLadvIndicator({
      status: 'canceled',
      wishDisciplines: [],
      ladvDisciplines: [pair('S5K', 'M35')],
    })).toBe('todo')
  })

  it('returns "none" when canceled and ladv is null', () => {
    expect(getRegistrationLadvIndicator({
      status: 'canceled',
      wishDisciplines: [pair('S5K', 'M35')],
      ladvDisciplines: null,
    })).toBe('none')
  })

  it('returns "ok" when canceled and ladv is empty array (coach already cleared)', () => {
    expect(getRegistrationLadvIndicator({
      status: 'canceled',
      wishDisciplines: [],
      ladvDisciplines: [],
    })).toBe('ok')
  })
})

describe('formatDisciplinePair', () => {
  it('formats a pair as "discipline label (age class label)"', () => {
    expect(formatDisciplinePair({ discipline: 'S5K', ageClass: 'M35' })).toBe('5 km Straße (M35)')
  })
})

describe('buildDisciplineStatusList', () => {
  it('returns an empty list for an empty wish', () => {
    expect(buildDisciplineStatusList([], [{ discipline: 'S5K', ageClass: 'M35' }])).toEqual([])
  })

  it('marks every line pending when nothing is reported to LADV yet', () => {
    expect(buildDisciplineStatusList([{ discipline: 'S5K', ageClass: 'M35' }], null)).toEqual([
      { label: '5 km Straße (M35)', ladvPending: true },
    ])
  })

  it('marks a line as not pending when it is reported to LADV unchanged', () => {
    const wish = [{ discipline: 'S5K', ageClass: 'M35' }]

    expect(buildDisciplineStatusList(wish, wish)).toEqual([
      { label: '5 km Straße (M35)', ladvPending: false },
    ])
  })

  it('marks only the lines missing from the LADV stand as pending', () => {
    const wish = [
      { discipline: 'S5K', ageClass: 'M35' },
      { discipline: 'S10K', ageClass: 'M35' },
    ]
    const ladv = [{ discipline: 'S5K', ageClass: 'M35' }]

    expect(buildDisciplineStatusList(wish, ladv)).toEqual([
      { label: '5 km Straße (M35)', ladvPending: false },
      { label: '10 km Straße (M35)', ladvPending: true },
    ])
  })

  it('marks a line pending when the age class differs from the LADV stand', () => {
    const wish = [{ discipline: 'S5K', ageClass: 'M35' }]
    const ladv = [{ discipline: 'S5K', ageClass: 'M30' }]

    expect(buildDisciplineStatusList(wish, ladv)).toEqual([
      { label: '5 km Straße (M35)', ladvPending: true },
    ])
  })

  it('ignores LADV disciplines that are not part of the wish', () => {
    const wish = [{ discipline: 'S5K', ageClass: 'M35' }]
    const ladv = [
      { discipline: 'S5K', ageClass: 'M35' },
      { discipline: 'S10K', ageClass: 'M35' },
    ]

    expect(buildDisciplineStatusList(wish, ladv)).toEqual([
      { label: '5 km Straße (M35)', ladvPending: false },
    ])
  })
})

describe('ladvTodo', () => {
  const pair = (discipline: string, ageClass: string) => ({ discipline, ageClass })

  it('asks to report a registered athlete whose wish differs from LADV', () => {
    expect(ladvTodo({
      status: 'registered',
      wishDisciplines: [pair('L800', 'M'), pair('S5K', 'M35')],
      ladvDisciplines: [pair('L800', 'M')],
    })).toEqual({ type: 'register', diff: [{ type: 'add', discipline: 'S5K', ageClass: 'M35' }] })
  })

  it('asks to report everything while nothing has been reported yet', () => {
    expect(ladvTodo({ status: 'registered', wishDisciplines: [pair('L800', 'M')], ladvDisciplines: null }))
      .toEqual({ type: 'register', diff: [{ type: 'add', discipline: 'L800', ageClass: 'M' }] })
  })

  it('asks to withdraw everything LADV still lists for a canceled athlete, whatever the wish', () => {
    expect(ladvTodo({
      status: 'canceled',
      wishDisciplines: [pair('L800', 'M')],
      ladvDisciplines: [pair('L800', 'M'), pair('S5K', 'M35')],
    })).toEqual({
      type: 'cancel',
      diff: [
        { type: 'remove', discipline: 'L800', ageClass: 'M' },
        { type: 'remove', discipline: 'S5K', ageClass: 'M35' },
      ],
    })
  })

  it('has nothing to do when LADV is up to date', () => {
    expect(ladvTodo({ status: 'registered', wishDisciplines: [pair('L800', 'M')], ladvDisciplines: [pair('L800', 'M')] })).toBeNull()
    expect(ladvTodo({ status: 'canceled', wishDisciplines: [pair('L800', 'M')], ladvDisciplines: null })).toBeNull()
    expect(ladvTodo({ status: 'canceled', wishDisciplines: [pair('L800', 'M')], ladvDisciplines: [] })).toBeNull()
  })

  it('has nothing to do for answers without an LADV report', () => {
    for (const status of ['yes', 'maybe', 'no'] as const) {
      expect(ladvTodo({ status, wishDisciplines: [pair('L800', 'M')], ladvDisciplines: null })).toBeNull()
    }
  })
})
