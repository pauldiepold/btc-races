import { markdownToLine } from '../markdown'

const MAX_LENGTH = 140

/** Anfang eines Beitrags oder Kommentars als Text eines Pushs, ohne Formatierung. */
export function pushExcerpt(markdown: string): string {
  // Nach Zeichen statt Code-Einheiten, damit kein Emoji zerteilt wird
  const characters = [...markdownToLine(markdown)]
  return characters.length > MAX_LENGTH ? `${characters.slice(0, MAX_LENGTH - 1).join('').trimEnd()}…` : characters.join('')
}
