import data from '~~/shared/data/emojis.json'
import { emojiKey } from '~~/shared/utils/threads/emoji-catalog'

// Nur auf dem Server: Im Browser gehören die Daten nicht ins Bundle (`useEmojiCatalog`).
const OFFERED = new Map(data.groups.flatMap(group => group.emojis.map(([emoji = '']) => [emojiKey(emoji), emoji])))

/**
 * Ein Emoji aus der Auswahl in einheitlicher Schreibweise, sonst `null`. Ohne sie zerfiele ❤️ in
 * zwei Etiketten.
 */
export function toReactionEmoji(input: string): string | null {
  return OFFERED.get(emojiKey(input)) ?? null
}
