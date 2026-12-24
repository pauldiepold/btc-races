import { describe, expect, it } from 'vitest'
import { createReactionSender, type ReactionChange } from '~~/shared/utils/reaction-sender'

/** Ein Server, dessen Antworten der Test einzeln gibt, und was der Client dabei zeigt. */
function setup() {
  const sent: string[] = []
  const events: string[] = []
  const answers: { resolve: () => void, reject: (error: Error) => void }[] = []
  let pending: ReactionChange[] = []
  const text = (c: ReactionChange) => `${c.commentId} ${c.emoji} ${c.active ? 'an' : 'aus'}`

  const change = createReactionSender({
    send: (c) => {
      sent.push(text(c))
      return new Promise<void>((resolve, reject) => answers.push({ resolve, reject }))
    },
    onPending: (changes) => {
      pending = changes
    },
    onSaved: c => events.push(`gespeichert: ${text(c)}`),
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
    pending: () => pending.map(text),
    accept: (i: number) => settle(() => answers[i]!.resolve()),
    refuse: (i: number) => settle(() => answers[i]!.reject(new Error('Fehler'))),
  }
}

describe('createReactionSender', () => {
  it('zeigt die Änderung sofort und hält sie, bis sie gespeichert ist', async () => {
    const t = setup()

    t.change({ commentId: 1, emoji: '👍', active: true })
    expect(t.pending()).toEqual(['1 👍 an'])
    expect(t.events).toEqual([])

    await t.accept(0)
    expect(t.pending()).toEqual([])
    expect(t.events).toEqual(['gespeichert: 1 👍 an'])
  })

  it('nimmt sie bei einem Fehler zurück und meldet ihn', async () => {
    const t = setup()

    t.change({ commentId: 1, emoji: '👍', active: true })
    await t.refuse(0)

    expect(t.pending()).toEqual([])
    expect(t.events).toEqual(['Fehler: 1 👍 an'])
  })

  it('schickt einen doppelten Tipp nur einmal', async () => {
    const t = setup()

    t.change({ commentId: 1, emoji: '👍', active: true })
    t.change({ commentId: 1, emoji: '👍', active: true })
    await t.accept(0)

    expect(t.sent).toEqual(['1 👍 an'])
  })

  it('schickt die Umkehr erst nach der Antwort, damit sie sich nicht überholen', async () => {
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

  it('meldet keinen Fehler zu einer Änderung, die schon überholt ist', async () => {
    const t = setup()

    t.change({ commentId: 1, emoji: '👍', active: true })
    t.change({ commentId: 1, emoji: '👍', active: false })
    await t.refuse(0)
    await t.accept(1)

    expect(t.events).toEqual(['gespeichert: 1 👍 aus'])
  })

  it('behandelt andere Emojis und Kommentare unabhängig', async () => {
    const t = setup()

    t.change({ commentId: 1, emoji: '👍', active: true })
    t.change({ commentId: 1, emoji: '🎉', active: true })
    t.change({ commentId: 2, emoji: '👍', active: true })
    expect(t.sent).toEqual(['1 👍 an', '1 🎉 an', '2 👍 an'])

    await t.refuse(1)
    expect(t.pending()).toEqual(['1 👍 an', '2 👍 an'])
  })
})
