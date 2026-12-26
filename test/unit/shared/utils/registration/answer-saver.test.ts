import { describe, expect, it } from 'vitest'
import { createAnswerSaver } from '~~/shared/utils/registration/answer-saver'

type Answer = 'yes' | 'maybe' | 'no'

/** Server und Seite nachgestellt; Anfragen bleiben offen, bis der Test sie beantwortet. */
function setup(initial: Answer | null = null) {
  const world = { server: initial, page: initial, override: null as Answer | null, online: true }
  const requests: { answer: Answer, succeed: () => Promise<void>, fail: (applied?: boolean) => Promise<void> }[] = []
  const errors: unknown[] = []

  const { choose, release } = createAnswerSaver<Answer>({
    stored: () => world.page,
    save: answer => new Promise<void>((resolve, reject) => {
      requests.push({
        answer,
        succeed: () => {
          world.server = answer
          resolve()
          return settle()
        },
        fail: (applied = false) => {
          if (applied) world.server = answer
          reject(new Error(answer))
          return settle()
        },
      })
    }),
    reload: async () => {
      if (world.online) world.page = world.server
      return world.online
    },
    show: (answer) => { world.override = answer },
    onError: (error) => { errors.push(error) },
  })

  return { world, requests, errors, choose, release, shown: () => world.override ?? world.page }
}

const settle = () => new Promise<void>(resolve => setTimeout(resolve))

describe('createAnswerSaver', () => {
  it('shows an answer right away and leaves the display to the page once saved', async () => {
    const { world, requests, errors, choose, shown } = setup()
    choose('yes')
    expect(shown()).toBe('yes')
    expect(world.page).toBeNull()

    await requests[0]!.succeed()
    expect(world).toMatchObject({ server: 'yes', page: 'yes', override: null })
    expect(errors).toEqual([])
  })

  it('does nothing when the shown answer is chosen again', async () => {
    const { requests, choose } = setup('yes')
    choose('yes')
    expect(requests).toHaveLength(0)

    choose('no')
    choose('no')
    await requests[0]!.succeed()
    expect(requests).toHaveLength(1)
  })

  it('returns to the previous answer and reports the error when saving fails', async () => {
    const { requests, errors, choose, shown } = setup('yes')
    choose('no')
    await requests[0]!.fail()
    expect(shown()).toBe('yes')
    expect(errors).toEqual([new Error('no')])
  })

  it('saves quick taps one after the other, skipping all but the last', async () => {
    const { world, requests, choose, shown } = setup()
    choose('yes')
    choose('maybe')
    choose('no')
    expect(requests.map(r => r.answer)).toEqual(['yes'])
    expect(shown()).toBe('no')

    await requests[0]!.succeed()
    expect(requests.map(r => r.answer)).toEqual(['yes', 'no'])
    expect(shown()).toBe('no')

    await requests[1]!.succeed()
    expect(world).toMatchObject({ server: 'no', page: 'no', override: null })
  })

  it('undoes a change that is still being saved', async () => {
    const { world, requests, choose } = setup('yes')
    choose('no')
    choose('yes')
    await requests[0]!.succeed()
    await requests[1]!.succeed()
    expect(world).toMatchObject({ server: 'yes', page: 'yes', override: null })
  })

  it('drops the error of an answer that has been replaced meanwhile', async () => {
    const { world, requests, errors, choose } = setup('yes')
    choose('no')
    choose('maybe')
    await requests[0]!.fail()
    await requests[1]!.succeed()
    expect(world).toMatchObject({ server: 'maybe', override: null })
    expect(errors).toEqual([])
  })

  it('goes back to the last saved answer when only the second one fails', async () => {
    const { requests, errors, choose, shown } = setup()
    choose('yes')
    choose('no')
    await requests[0]!.succeed()
    await requests[1]!.fail()
    expect(shown()).toBe('yes')
    expect(errors).toHaveLength(1)
  })

  it('sends the previous answer again when it is unclear whether the change got through', async () => {
    const { world, requests, errors, choose, shown } = setup('yes')
    choose('no')
    choose('yes')
    await requests[0]!.fail(true)
    expect(requests.map(r => r.answer)).toEqual(['no', 'yes'])
    await requests[1]!.succeed()
    expect(world.server).toBe('yes')
    expect(shown()).toBe('yes')
    expect(errors).toEqual([])
  })

  it('reports no error when the answer turns out to be saved', async () => {
    const { requests, errors, choose, shown } = setup('yes')
    choose('no')
    await requests[0]!.fail(true)
    expect(shown()).toBe('no')
    expect(errors).toEqual([])
  })

  it('keeps the last confirmed answer while the page cannot be reloaded', async () => {
    const { world, requests, errors, choose, shown } = setup('yes')
    world.online = false
    choose('no')
    await requests[0]!.succeed()
    expect(world.page).toBe('yes')
    expect(shown()).toBe('no')

    choose('maybe')
    await requests[1]!.fail()
    expect(shown()).toBe('no')
    expect(errors).toHaveLength(1)
  })

  it('follows the page again as soon as it has new data, but not while saving', async () => {
    const { world, requests, choose, release, shown } = setup('yes')
    world.online = false
    choose('no')
    release()
    expect(shown()).toBe('no')

    await requests[0]!.succeed()
    world.page = 'maybe'
    release()
    expect(shown()).toBe('maybe')
  })

  it('does not lose a tap made while the page is reloading', async () => {
    const { world, requests, choose, shown } = setup()
    choose('yes')
    const saved = requests[0]!.succeed()
    // Zwei Schritte weiter: gespeichert, das Neuladen läuft.
    await Promise.resolve()
    choose('no')
    await saved
    await requests[1]!.succeed()
    expect(world.server).toBe('no')
    expect(shown()).toBe('no')
  })
})
