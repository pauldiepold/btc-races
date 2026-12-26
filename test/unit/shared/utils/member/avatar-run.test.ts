import { describe, expect, it, vi } from 'vitest'
import { avatarActionLabel, avatarCounts, emptyAvatarRun, loadAvatars, openAvatars, UnreadableImageError } from '~~/shared/utils/member/avatar-run'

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

describe('what is left to load', () => {
  const pending = (id: number, outdated = false) => ({ id, firstName: `P${id}`, lastName: null, outdated })
  const known = ({ withoutImage = [], justLoaded = [] }: { withoutImage?: number[], justLoaded?: number[] } = {}) =>
    ({ withoutImage: new Set(withoutImage), justLoaded: new Set(justLoaded) })
  const avatars = { loaded: 17, pending: [pending(1), pending(2), pending(3, true), pending(4, true)] }

  it('leaves out what was just loaded and what Campai does not have', () => {
    expect(names(openAvatars(avatars.pending, known()))).toEqual([1, 2, 3, 4])
    expect(names(openAvatars(avatars.pending, known({ withoutImage: [1], justLoaded: [3] })))).toEqual([2, 4])
  })

  it('counts missing and outdated avatars separately', () => {
    expect(avatarCounts(avatars, known())).toEqual({ loaded: 17, missing: 2, outdated: 2, withoutImage: 0 })
  })

  it('counts what was just loaded as loaded, even before the server says so', () => {
    expect(avatarCounts(avatars, known({ withoutImage: [1], justLoaded: [2, 3] })))
      .toEqual({ loaded: 19, missing: 0, outdated: 1, withoutImage: 1 })
  })

  it('names the next step', () => {
    const failed = (...ids: number[]) => ({ ...emptyAvatarRun<{ id: number }>(), failed: ids.map(id => ({ person: person(id), reason: 'Keine Verbindung' })) })

    expect(avatarActionLabel([], emptyAvatarRun())).toBe('Alle geladen')
    expect(avatarActionLabel([person(1), person(2)], emptyAvatarRun())).toBe('2 laden')
    // Angehalten: Es sind auch welche offen, die noch gar nicht dran waren.
    expect(avatarActionLabel([person(1), person(2)], failed(1))).toBe('2 laden')
    expect(avatarActionLabel([person(1), person(2)], failed(1, 2))).toBe('Nochmal')
  })
})
