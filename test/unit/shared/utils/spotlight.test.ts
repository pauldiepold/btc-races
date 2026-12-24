import { describe, expect, it } from 'vitest'
import { spotlightBox } from '~~/shared/utils/spotlight'

const area = { top: 100, bottom: 700 }
const padding = { x: 6, y: 3 }

describe('spotlightBox', () => {
  it('umschließt alle Teile mit Rand', () => {
    const parts = [
      { top: 200, bottom: 234, left: 12, right: 46 },
      { top: 200, bottom: 220, left: 56, right: 150 },
      { top: 224, bottom: 280, left: 56, right: 348 },
    ]
    expect(spotlightBox(parts, area, padding)).toEqual({ top: 197, left: 6, width: 348, height: 86 })
  })

  it('endet an den festen Leisten oben und unten', () => {
    const box = spotlightBox([{ top: 60, bottom: 900, left: 50, right: 300 }], area, padding)
    expect(box).toEqual({ top: 100, left: 44, width: 262, height: 600 })
  })

  it('gibt es nicht, wenn alles unter einer Leiste liegt', () => {
    expect(spotlightBox([{ top: 20, bottom: 90, left: 50, right: 300 }], area, padding)).toBeNull()
  })

  it('übergeht Teile ohne Fläche', () => {
    const parts = [
      { top: 0, bottom: 0, left: 0, right: 0 },
      { top: 200, bottom: 240, left: 50, right: 300 },
    ]
    expect(spotlightBox(parts, area, padding)).toEqual({ top: 197, left: 44, width: 262, height: 46 })
    expect(spotlightBox([parts[0]!], area, padding)).toBeNull()
    expect(spotlightBox([], area, padding)).toBeNull()
  })
})
