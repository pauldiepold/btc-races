/** Die schnellen Emojis über den Aktionen, in einheitlicher Schreibweise. */
export const QUICK_REACTIONS = ['👍', '\u2764\uFE0F', '😂', '🎉', '💪'] as const

const withoutStyle = (emoji: string) => emoji.replaceAll('\uFE0F', '')

const ALLOWED = new Map(QUICK_REACTIONS.map(emoji => [withoutStyle(emoji), emoji]))

/**
 * Ein erlaubtes Emoji in einheitlicher Schreibweise, sonst `null`. Manche Tastaturen lassen das
 * unsichtbare Zeichen für die bunte Darstellung weg, ❤️ zerfiele sonst in zwei Etiketten.
 */
export function toReactionEmoji(input: string): string | null {
  return ALLOWED.get(withoutStyle(input)) ?? null
}
