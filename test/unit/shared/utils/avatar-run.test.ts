import { describe, expect, it, vi } from 'vitest'
import { loadAvatars, UnreadableImageError } from '~~/shared/utils/avatar-run'

const person = (id: number) => ({ id })
const names = (people: { id: number }[]) => people.map(({ id }) => id)
const never = () => false

describe('loadAvatars', () => {
  it('loads one avatar after the other and reports the progress', async () => {
    const running: number[] = []
    let parallel = 0
    const load = async ({ id }: { id: number }) => {
      parallel = Math.max(parallel, running.push(id))
      await Promise.resolve()
      running.pop()
    }
    const progress: [number, number][] = []

    const result = await loadAvatars([person(1), person(2)], {
      load,
      isStopped: never,
      onProgress: ({ loaded, withoutImage, failed }) => progress.push([loaded.length, withoutImage.length + failed.length]),
    })

    expect(names(result.loaded)).toEqual([1, 2])
    expect(parallel).toBe(1)
    expect(progress).toEqual([[1, 0], [2, 0]])
  })

  it('counts an avatar that Campai does not have as without image, not as failed', async () => {
    const load = async () => {
      throw Object.assign(new Error('Not Found'), { statusCode: 404 })
    }

    const result = await loadAvatars([person(1)], { load, isStopped: never })

    expect(names(result.withoutImage)).toEqual([1])
    expect(result.failed).toEqual([])
  })

  it.each([
    ['Campai does not answer', Object.assign(new Error('Bad Gateway'), { statusCode: 502 }), 'Campai liefert das Bild gerade nicht'],
    ['there is no connection', new TypeError('Failed to fetch'), 'Keine Verbindung'],
    ['the file is no image', new UnreadableImageError(), 'Das Bild lässt sich nicht öffnen'],
    ['the server fails', Object.assign(new Error('Server Error'), { statusCode: 500 }), 'Unerwarteter Fehler'],
  ])('goes on after a failure and names the reason: %s', async (_, error, reason) => {
    const load = async ({ id }: { id: number }) => {
      if (id === 1) throw error
    }

    const result = await loadAvatars([person(1), person(2)], { load, isStopped: never })

    expect(result.failed).toEqual([{ person: { id: 1 }, reason }])
    expect(names(result.loaded)).toEqual([2])
  })

  it('finishes the current avatar when stopped, but starts no other', async () => {
    let stopped = false
    const load = vi.fn(async () => {
      stopped = true
    })

    const result = await loadAvatars([person(1), person(2)], { load, isStopped: () => stopped })

    expect(names(result.loaded)).toEqual([1])
    expect(load).toHaveBeenCalledTimes(1)
  })
})
