import { describe, expect, it } from 'vitest'
import { createReactionSender, type ReactionChange } from '~~/shared/utils/threads/reaction-sender'

/** Ein Server, dessen Antworten der Test einzeln gibt, und was der Client dabei zeigt. */
function setup({ saved = false } = {}) {
  const sent: string[] = []
  const events: string[] = []
  const answers: { resolve: () => void, reject: (error: Error) => void }[] = []
  let pending: ReactionChange[] = []
  /** Jede Anzeige der Reaktion: die offene Änderung, sonst der gespeicherte Stand. */
  const shown: boolean[] = []
  const show = () => shown.push(pending.at(-1)?.active ?? saved)
  const text = (c: ReactionChange) => `${c.commentId} ${c.emoji} ${c.active ? 'an' : 'aus'}`

  const change = createReactionSender({
    send: (c) => {
      sent.push(text(c))
      return new Promise<void>((resolve, reject) => answers.push({ resolve, reject }))
    },
    onPending: (changes) => {
      pending = changes
      show()
    },
    onSaved: (c) => {
      saved = c.active
      show()
      events.push(`gespeichert: ${text(c)}`)
    },
    onFailed: (c, error) => events.push(`${(error as Error).message}: ${text(c)}`),
  })

  async function settle(run: () => void) {
    run()
    await new Promise(resolve => setTimeout(resolve))
  }
  return {
    change,
    sent,
    events,
    shown,
    pending: () => pending.map(text),
    accept: (i: number) => settle(() => answers[i]!.resolve()),
    refuse: (i: number) => settle(() => answers[i]!.reject(new Error('Fehler'))),
  }
}

describe('createReactionSender', () => {
  it('shows the change at once and keeps it until it is saved', async () => {
    const t = setup()

    t.change({ commentId: 1, emoji: '👍', active: true })
    expect(t.pending()).toEqual(['1 👍 an'])
    expect(t.events).toEqual([])

    await t.accept(0)
    expect(t.pending()).toEqual([])
    expect(t.events).toEqual(['gespeichert: 1 👍 an'])
  })

  it('takes the change back on an error and reports it', async () => {
    const t = setup()

    t.change({ commentId: 1, emoji: '👍', active: true })
    await t.refuse(0)

    expect(t.pending()).toEqual([])
    expect(t.events).toEqual(['Fehler: 1 👍 an'])
  })

  it('sends a repeated tap only once', async () => {
    const t = setup()

    t.change({ commentId: 1, emoji: '👍', active: true })
    t.change({ commentId: 1, emoji: '👍', active: true })
    await t.accept(0)

    expect(t.sent).toEqual(['1 👍 an'])
  })

  it('sends the reversal only after the answer so that they cannot overtake each other', async () => {
    const t = setup()

    t.change({ commentId: 1, emoji: '👍', active: true })
    t.change({ commentId: 1, emoji: '👍', active: false })
    expect(t.sent).toEqual(['1 👍 an'])
    expect(t.pending()).toEqual(['1 👍 aus'])

    await t.accept(0)
    expect(t.sent).toEqual(['1 👍 an', '1 👍 aus'])
    expect(t.pending()).toEqual(['1 👍 aus'])

    await t.accept(1)
    expect(t.pending()).toEqual([])
    expect(t.events.at(-1)).toBe('gespeichert: 1 👍 aus')
  })

  it.each([true, false])('falls back to the saved change when its reversal fails (first change: %s)', async (active) => {
    const t = setup({ saved: !active })

    t.change({ commentId: 1, emoji: '👍', active })
    t.change({ commentId: 1, emoji: '👍', active: !active })
    await t.accept(0)
    await t.refuse(1)

    expect(t.pending()).toEqual([])
    expect(t.shown.at(-1)).toBe(active)
  })

  it('does not flicker when the first change is saved before its reversal', async () => {
    const t = setup()

    t.change({ commentId: 1, emoji: '👍', active: true })
    t.change({ commentId: 1, emoji: '👍', active: false })
    await t.accept(0)
    await t.accept(1)

    expect(t.shown[0]).toBe(true)
    expect(t.shown.slice(1)).not.toContain(true)
  })

  it('reports no error for a change that is already superseded', async () => {
    const t = setup()

    t.change({ commentId: 1, emoji: '👍', active: true })
    t.change({ commentId: 1, emoji: '👍', active: false })
    await t.refuse(0)
    await t.accept(1)

    expect(t.events).toEqual(['gespeichert: 1 👍 aus'])
  })

  it('handles other emojis and comments independently', async () => {
    const t = setup()

    t.change({ commentId: 1, emoji: '👍', active: true })
    t.change({ commentId: 1, emoji: '🎉', active: true })
    t.change({ commentId: 2, emoji: '👍', active: true })
    expect(t.sent).toEqual(['1 👍 an', '1 🎉 an', '2 👍 an'])

    await t.refuse(1)
    expect(t.pending()).toEqual(['1 👍 an', '2 👍 an'])
  })
})
