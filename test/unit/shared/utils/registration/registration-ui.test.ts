import { describe, expect, it } from 'vitest'
import { ladvLineHint } from '~~/shared/utils/registration/registration-ui'

const S5K = { discipline: 'S5K', ageClass: 'M35' }

describe('ladvLineHint', () => {
  it('confirms a discipline that is reported to LADV as wanted', () => {
    expect(ladvLineHint(S5K, [S5K], [S5K])).toMatchObject({
      label: 'In LADV gemeldet',
      class: 'text-(--status-positive)',
    })
  })

  it('asks to report a discipline that LADV does not have yet', () => {
    const hint = { label: 'In LADV anmelden', class: 'text-(--status-tentative)' }
    expect(ladvLineHint(S5K, [S5K], [{ discipline: 'S10K', ageClass: 'M35' }])).toMatchObject(hint)
    expect(ladvLineHint(S5K, [S5K], null)).toMatchObject(hint)
  })

  it('names the age class LADV still has when it differs', () => {
    expect(ladvLineHint(S5K, [S5K], [{ discipline: 'S5K', ageClass: 'M' }])).toMatchObject({
      label: 'Altersklasse in LADV ändern (war: Männer)',
      class: 'text-(--status-tentative)',
    })
  })

  it('asks to cancel a deselected discipline that LADV still has', () => {
    expect(ladvLineHint({ discipline: 'S5K', ageClass: null }, [], [S5K])).toMatchObject({
      label: 'In LADV abmelden',
      class: 'text-(--status-negative)',
    })
  })

  it('says nothing about a discipline that is neither wanted nor reported', () => {
    expect(ladvLineHint({ discipline: 'S10K', ageClass: null }, [S5K], [S5K])).toBeNull()
    expect(ladvLineHint({ discipline: 'S10K', ageClass: null }, [], null)).toBeNull()
  })
})
