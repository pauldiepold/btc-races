import { describe, it, expect } from 'vitest'
import { anchorScrollPlan } from '~~/shared/utils/anchor-scroll'

const base = {
  anchorTop: 300,
  anchorBottom: 400,
  sheetHeight: 300,
  viewportHeight: 800,
  margin: 12,
  visibleTop: 0,
  scrollY: 0,
  scrollHeight: 2000,
  spacerHeight: 0,
}

describe('anchorScrollPlan', () => {
  it('scrollt nicht, wenn die Blase über dem Sheet sichtbar ist', () => {
    expect(anchorScrollPlan(base)).toEqual({ delta: 0, missing: 0 })
  })

  it('scrollt um die verdeckte Höhe plus Rand', () => {
    // sichtbar bis 800 - 300 - 12 = 488; Blasenunterkante 600 → 112
    const plan = anchorScrollPlan({ ...base, anchorTop: 500, anchorBottom: 600 })
    expect(plan).toEqual({ delta: 112, missing: 0 })
  })

  it('scrollt nie weiter, als die Blasenoberkante sichtbar bleibt', () => {
    // Blase höher als der freie Bereich: Oberkante 100 → max. 88
    const plan = anchorScrollPlan({ ...base, anchorTop: 100, anchorBottom: 700 })
    expect(plan.delta).toBe(88)
  })

  it('lässt die Oberkante nicht unter die festen Leisten rutschen', () => {
    const plan = anchorScrollPlan({ ...base, anchorTop: 200, anchorBottom: 700, visibleTop: 96 })
    expect(plan.delta).toBe(92)
  })

  it('liefert fehlende Platzhalterhöhe, wenn die Seite zu kurz zum Scrollen ist', () => {
    const plan = anchorScrollPlan({
      ...base, anchorTop: 500, anchorBottom: 600, scrollHeight: 850, scrollY: 0,
    })
    // maxScroll = 850 - 800 = 50; nötig 112 → fehlen 62
    expect(plan).toEqual({ delta: 112, missing: 62 })
  })

  it('rechnet einen bereits vorhandenen Platzhalter aus der Seitenhöhe heraus', () => {
    const plan = anchorScrollPlan({
      ...base, anchorTop: 500, anchorBottom: 600, scrollHeight: 950, spacerHeight: 100,
    })
    // maxScroll = 950 - 100 - 800 = 50 → fehlen 62
    expect(plan.missing).toBe(62)
  })
})
