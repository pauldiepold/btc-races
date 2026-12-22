import { describe, expect, it } from 'vitest'
import { areaAboveKeyboard } from '~~/shared/utils/visible-area'

describe('areaAboveKeyboard', () => {
  it('is null while no keyboard covers the page', () => {
    expect(areaAboveKeyboard({ layoutHeight: 844, height: 844, offsetTop: 0 })).toBeNull()
  })

  it('ignores small differences such as a collapsing address bar', () => {
    expect(areaAboveKeyboard({ layoutHeight: 844, height: 760, offsetTop: 0 })).toBeNull()
  })

  it('describes the area above an open keyboard', () => {
    expect(areaAboveKeyboard({ layoutHeight: 844, height: 508, offsetTop: 0 }))
      .toEqual({ top: 0, height: 508, bottom: 336 })
  })

  it('follows the browser when it shifts the page up for the focused field', () => {
    expect(areaAboveKeyboard({ layoutHeight: 844, height: 508, offsetTop: 200 }))
      .toEqual({ top: 200, height: 508, bottom: 136 })
  })

  it('never reports a negative distance to the bottom edge', () => {
    expect(areaAboveKeyboard({ layoutHeight: 844, height: 508, offsetTop: 340 }))
      .toEqual({ top: 340, height: 508, bottom: 0 })
  })

  it('is null when zoomed in: a smaller visible area is not a keyboard then', () => {
    expect(areaAboveKeyboard({ layoutHeight: 844, height: 422, offsetTop: 100, scale: 2 })).toBeNull()
  })
})
