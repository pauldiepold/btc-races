import type { CommentReaction, ReactionMember } from '../types/threads'
import { QUICK_REACTIONS } from './reaction-emojis'
import { ownFirst } from './registration-list'

/** Etikett unter einem Kommentar: ein Emoji mit Anzahl. */
export type ReactionTag = {
  emoji: string
  count: number
  own: boolean
  /** Wer reagiert hat, siehe `reactionNames`. */
  names: string[]
  /** Für Screenreader: „👍, 3 Reaktionen, auch von dir“. */
  label: string
}

function isOwn(reaction: CommentReaction | undefined, ownUserId: number | null): boolean {
  return ownUserId !== null && !!reaction?.members.some(m => m.userId === ownUserId)
}

/** Wer mit diesem Emoji reagiert hat: man selbst zuerst als „Du“, die anderen nach der Vergabe. */
export function reactionNames(reaction: CommentReaction, ownUserId: number | null): string[] {
  return ownFirst(reaction.members, ownUserId).map(m => m.userId === ownUserId ? 'Du' : m.name ?? 'Unbekannt')
}

export function reactionTags(reactions: readonly CommentReaction[], ownUserId: number | null): ReactionTag[] {
  return reactions.map((reaction) => {
    const count = reaction.members.length
    const own = isOwn(reaction, ownUserId)
    const label = [
      reaction.emoji,
      count === 1 ? '1 Reaktion' : `${count} Reaktionen`,
      ...(own ? [count === 1 ? 'von dir' : 'auch von dir'] : []),
    ].join(', ')
    return { emoji: reaction.emoji, count, own, names: reactionNames(reaction, ownUserId), label }
  })
}

export type QuickReaction = { emoji: string, own: boolean }

/** Die Reihe über den Aktionen. */
export function quickReactions(reactions: readonly CommentReaction[], ownUserId: number | null): QuickReaction[] {
  return QUICK_REACTIONS.map(emoji => ({ emoji, own: isOwn(reactions.find(r => r.emoji === emoji), ownUserId) }))
}

/** Emojis, mit denen man selbst reagiert hat. */
export function ownEmojis(reactions: readonly CommentReaction[], ownUserId: number | null): string[] {
  return reactions.filter(reaction => isOwn(reaction, ownUserId)).map(({ emoji }) => emoji)
}

/** Der Stand, nachdem `member` mit `emoji` reagiert (`active`) oder das zurückgenommen hat. */
export function withReaction(
  reactions: readonly CommentReaction[],
  emoji: string,
  member: ReactionMember,
  active: boolean,
): CommentReaction[] {
  if (active && !reactions.some(r => r.emoji === emoji)) return [...reactions, { emoji, members: [member] }]
  return reactions
    .map((reaction) => {
      if (reaction.emoji !== emoji || isOwn(reaction, member.userId) === active) return reaction
      const others = reaction.members.filter(m => m.userId !== member.userId)
      return { emoji, members: active ? [...others, member] : others }
    })
    .filter(reaction => reaction.members.length > 0)
}
