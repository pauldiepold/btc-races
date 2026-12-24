import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createLongPress } from '~~/shared/utils/long-press'

const AT = { x: 100, y: 200 }

function setup() {
  const onLongPress = vi.fn()
  const onEnd = vi.fn()
  return { onLongPress, onEnd, press: createLongPress<string>({ onLongPress, onEnd }) }
}

describe('createLongPress', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('reports a long press while the finger is still down, exactly once', () => {
    const { press, onLongPress } = setup()

    press.start('👍', AT)
    vi.advanceTimersByTime(300)
    expect(onLongPress).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1000)

    expect(onLongPress.mock.calls).toEqual([['👍']])
  })

  it('keeps a short tap a tap', () => {
    const { press, onLongPress, onEnd } = setup()

    press.start('👍', AT)
    vi.advanceTimersByTime(150)
    press.release()

    expect(press.fired()).toBe(false)
    expect(onEnd).toHaveBeenCalledOnce()
    vi.advanceTimersByTime(1000)
    expect(onLongPress).not.toHaveBeenCalled()
  })

  it('treats a moving finger as scrolling', () => {
    const { press, onLongPress } = setup()

    press.start('👍', AT)
    press.move({ x: 100, y: 215 })
    vi.advanceTimersByTime(1000)

    expect(onLongPress).not.toHaveBeenCalled()
  })

  it('tolerates slight trembling', () => {
    const { press, onLongPress } = setup()

    press.start('👍', AT)
    press.move({ x: 103, y: 196 })
    vi.advanceTimersByTime(1000)

    expect(onLongPress).toHaveBeenCalledOnce()
  })

  it('does nothing when the browser takes over the gesture', () => {
    const { press, onLongPress } = setup()

    press.start('👍', AT)
    press.cancel()
    vi.advanceTimersByTime(1000)

    expect(onLongPress).not.toHaveBeenCalled()
  })

  it('counts an earlier system context menu as a long press', () => {
    const { press, onLongPress } = setup()

    press.start('👍', AT)
    vi.advanceTimersByTime(200)
    press.systemMenu()
    vi.advanceTimersByTime(1000)

    expect(onLongPress).toHaveBeenCalledOnce()
  })

  it('stays active briefly after release so that the following click is ignored', () => {
    const { press, onEnd } = setup()

    press.start('👍', AT)
    vi.advanceTimersByTime(1000)
    press.release()
    vi.advanceTimersByTime(50)
    expect(press.fired()).toBe(true)
    expect(onEnd).not.toHaveBeenCalled()

    vi.advanceTimersByTime(1000)
    expect(press.fired()).toBe(false)
    expect(onEnd).toHaveBeenCalledOnce()
  })

  it('counts a new tap right afterwards again', () => {
    const { press, onLongPress } = setup()

    press.start('👍', AT)
    vi.advanceTimersByTime(1000)
    press.release()
    press.start('🎉', AT)
    press.release()

    expect(press.fired()).toBe(false)
    vi.advanceTimersByTime(1000)
    expect(onLongPress).toHaveBeenCalledOnce()
  })

  it('ends everything immediately on stop', () => {
    const { press, onLongPress, onEnd } = setup()

    press.start('👍', AT)
    press.stop()
    vi.advanceTimersByTime(1000)

    expect(onLongPress).not.toHaveBeenCalled()
    expect(onEnd).toHaveBeenCalledOnce()
  })
})
