/** Eine Reihe in der Auswahl. */
const MAX_RECENT = 8

const KEY_PREFIX = 'recent-emojis:'

/** Je Mitglied: Endet die Session ohne Ausloggen, sieht das nächste sie nicht. */
const storageKey = (userId: number) => `${KEY_PREFIX}${userId}`

/** Zuletzt benutzte Emojis, das neueste zuerst. Sie liegen nur auf dem Gerät. */
export function readRecentEmojis(storage: Storage, userId: number): string[] {
  try {
    const stored: unknown = JSON.parse(storage.getItem(storageKey(userId)) ?? '[]')
    return Array.isArray(stored) ? stored.filter(emoji => typeof emoji === 'string') : []
  }
  catch {
    return []
  }
}

export function addRecentEmoji(storage: Storage, userId: number, emoji: string) {
  const recent = [emoji, ...readRecentEmojis(storage, userId).filter(other => other !== emoji)]
  try {
    storage.setItem(storageKey(userId), JSON.stringify(recent.slice(0, MAX_RECENT)))
  }
  catch {
    // Speicher voll: Dann bleibt die Reihe, wie sie war.
  }
}

/** Die aller Mitglieder auf dem Gerät, beim Ausloggen. */
export function clearRecentEmojis(storage: Storage) {
  const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index))
  for (const key of keys) {
    if (key?.startsWith(KEY_PREFIX)) storage.removeItem(key)
  }
}
