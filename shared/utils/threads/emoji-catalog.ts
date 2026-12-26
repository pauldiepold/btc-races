export interface CatalogEmoji {
  emoji: string
  /** Deutscher Name, etwa „Tortenstück“. */
  label: string
  /** Name und Suchbegriffe, für die Suche vereinheitlicht. */
  searchLabel: string
  searchKeywords: string
}

export interface EmojiGroup {
  id: string
  label: string
  emojis: CatalogEmoji[]
}

/** Aufbau von `shared/data/emojis.json`, je Emoji: Zeichen, Name, weitere Suchbegriffe. */
export interface EmojiData {
  groups: { id: string, label: string, emojis: string[][] }[]
}

/** Emoji ohne das unsichtbare Zeichen für die bunte Darstellung, das manche Tastaturen weglassen. */
export const emojiKey = (emoji: string) => emoji.replaceAll('\uFE0F', '')

/**
 * Kleinschreibung, „ä“ und „ae“ gleich, „ß“ wie „ss“, zwischen den Wörtern je ein Leerzeichen.
 * „ue“ in „Feuer“ wird dabei auch zu „u“. Das schadet nicht, weil es für die Eingabe genauso gilt.
 */
function searchText(text: string): string {
  const folded = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036F]/g, '')
    .replaceAll('ß', 'ss')
    .replace(/([aou])e/g, '$1')
  return ` ${folded.split(/[^\p{L}\p{N}]+/u).filter(Boolean).join(' ')} `
}

/** Bereitet die geladenen Daten für Anzeige und Suche auf. */
export function readEmojiCatalog({ groups }: EmojiData): EmojiGroup[] {
  return groups.map(({ id, label, emojis }) => ({
    id,
    label,
    emojis: emojis.map(([emoji = '', name = '', keywords = '']) => ({
      emoji,
      label: name,
      searchLabel: searchText(name),
      searchKeywords: searchText(keywords),
    })),
  }))
}

/** Je kleiner, desto besser: ganzes Wort, Wortanfang, mitten im Wort, jeweils der Name vor den Suchbegriffen. */
function wordRank({ searchLabel, searchKeywords }: CatalogEmoji, word: string): number {
  const patterns = [` ${word} `, ` ${word}`, word]
  const ranks = patterns.flatMap(pattern => [searchLabel.includes(pattern), searchKeywords.includes(pattern)])
  const rank = ranks.indexOf(true)
  return rank < 0 ? Infinity : rank
}

/** Emojis, auf die jedes Suchwort passt, beste Treffer zuerst. Ein eingegebenes Emoji findet sich selbst. */
export function searchEmojis(catalog: readonly EmojiGroup[], search: string): CatalogEmoji[] {
  const all = catalog.flatMap(group => group.emojis)
  const typed = emojiKey(search.trim())
  const same = all.filter(({ emoji }) => emojiKey(emoji) === typed)
  if (same.length) return same

  const words = searchText(search).trim().split(' ').filter(Boolean)
  if (!words.length) return []
  return all
    .map(emoji => ({ emoji, rank: Math.max(...words.map(word => wordRank(emoji, word))) }))
    .filter(({ rank }) => rank < Infinity)
    .sort((a, b) => a.rank - b.rank)
    .map(({ emoji }) => emoji)
}
