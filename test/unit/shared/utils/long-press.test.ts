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

  it('meldet langes Drücken noch während der Finger liegt, genau einmal', () => {
    const { press, onLongPress } = setup()

    press.start('👍', AT)
    vi.advanceTimersByTime(300)
    expect(onLongPress).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1000)

    expect(onLongPress.mock.calls).toEqual([['👍']])
  })

  it('ein kurzer Tipp bleibt ein Tipp', () => {
    const { press, onLongPress, onEnd } = setup()

    press.start('👍', AT)
    vi.advanceTimersByTime(150)
    press.release()

    expect(press.fired()).toBe(false)
    expect(onEnd).toHaveBeenCalledOnce()
    vi.advanceTimersByTime(1000)
    expect(onLongPress).not.toHaveBeenCalled()
  })

  it('wandert der Finger, ist es Scrollen', () => {
    const { press, onLongPress } = setup()

    press.start('👍', AT)
    press.move({ x: 100, y: 215 })
    vi.advanceTimersByTime(1000)

    expect(onLongPress).not.toHaveBeenCalled()
  })

  it('leichtes Zittern bricht nicht ab', () => {
    const { press, onLongPress } = setup()

    press.start('👍', AT)
    press.move({ x: 103, y: 196 })
    vi.advanceTimersByTime(1000)

    expect(onLongPress).toHaveBeenCalledOnce()
  })

  it('übernimmt der Browser die Geste, passiert nichts', () => {
    const { press, onLongPress } = setup()

    press.start('👍', AT)
    press.cancel()
    vi.advanceTimersByTime(1000)

    expect(onLongPress).not.toHaveBeenCalled()
  })

  it('will das System vorher sein Kontextmenü öffnen, gilt das als langes Drücken', () => {
    const { press, onLongPress } = setup()

    press.start('👍', AT)
    vi.advanceTimersByTime(200)
    press.systemMenu()
    vi.advanceTimersByTime(1000)

    expect(onLongPress).toHaveBeenCalledOnce()
  })

  it('gilt nach dem Loslassen kurz weiter, damit der folgende Klick nicht zählt', () => {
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

  it('ein neuer Tipp direkt danach zählt wieder', () => {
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

  it('stop beendet alles sofort', () => {
    const { press, onLongPress, onEnd } = setup()

    press.start('👍', AT)
    press.stop()
    vi.advanceTimersByTime(1000)

    expect(onLongPress).not.toHaveBeenCalled()
    expect(onEnd).toHaveBeenCalledOnce()
  })
})
