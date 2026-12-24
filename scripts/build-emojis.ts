/**
 * Erzeugt `shared/data/emojis.json`: alle Emojis der Auswahl mit deutschen Namen und Suchbegriffen.
 *
 * Aufruf: pnpm emojis:build (braucht Internet, danach `pnpm test`)
 * Quelle und Lizenzen: shared/data/README.md. Eine neue `VERSION` auch dort nachtragen.
 *
 * Der Datensatz ist 52 MB groß und deshalb keine Abhängigkeit des Projekts.
 */
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const VERSION = '18.0.0'
const SOURCE = `https://cdn.jsdelivr.net/npm/emojibase-data@${VERSION}/de/data.json`
const TARGET = fileURLToPath(new URL('../shared/data/emojis.json', import.meta.url))

/** Neuere Emojis zeigen viele Geräte noch als Kästchen. */
const MAX_EMOJI_VERSION = 15

/** Reihenfolge und Namen in der Auswahl, `source` ist die Nummer der Gruppe in Emojibase. Ihre Nummer 2 sind nur Hautfarben. */
const GROUPS = [
  { id: 'smileys', label: 'Smileys', source: 0 },
  { id: 'people', label: 'Menschen', source: 1 },
  { id: 'nature', label: 'Tiere und Natur', source: 3 },
  { id: 'food', label: 'Essen und Trinken', source: 4 },
  { id: 'activities', label: 'Aktivitäten', source: 6 },
  { id: 'travel', label: 'Reisen und Orte', source: 5 },
  { id: 'objects', label: 'Gegenstände', source: 7 },
  { id: 'symbols', label: 'Symbole', source: 8 },
  { id: 'flags', label: 'Flaggen', source: 9 },
]

interface SourceEmoji {
  emoji: string
  label: string
  tags?: string[]
  /** Fehlt bei einzelnen Buchstaben, aus denen Flaggen bestehen. */
  group?: number
  order?: number
  version: number
}

const response = await fetch(SOURCE)
if (!response.ok) throw new Error(`${SOURCE}: ${response.status}`)
// Varianten mit Hautfarbe stecken in `skins` und fallen damit weg.
const source = await response.json() as SourceEmoji[]

function entry({ emoji, label, tags = [] }: SourceEmoji): string {
  const keywords = tags.filter(tag => !label.toLowerCase().includes(tag.toLowerCase()))
  return JSON.stringify([emoji, label, keywords.join(', ')])
}

const groups = GROUPS.map(({ id, label, source: number }) => {
  const emojis = source
    .filter(e => e.group === number && e.version <= MAX_EMOJI_VERSION)
    .sort((a, b) => a.order! - b.order!)
  return `{"id":"${id}","label":"${label}","emojis":[\n${emojis.map(entry).join(',\n')}\n]}`
})

// Ein Emoji je Zeile: So bleibt eine neue Version im Diff lesbar.
writeFileSync(TARGET, `{"source":"emojibase-data ${VERSION} (MIT, Miles Johnson), Unicode CLDR (Unicode-3.0)","groups":[\n${groups.join(',\n')}\n]}\n`)
console.log(`${TARGET} geschrieben`)
