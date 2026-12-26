// Eigene Muster statt `\p{RGI_Emoji}` oder `Intl.Segmenter`: Beides fehlt älteren Browsern.
const STYLE = String.raw`(?:\uFE0F|\p{Emoji_Modifier})`
const PICTURE = String.raw`\p{Extended_Pictographic}`
const EMOJI = [
  // Flaggen: Länder als Buchstabenpaar, Landesteile (Schottland) mit angehängtem Kürzel
  String.raw`\p{Regional_Indicator}{2}`,
  String.raw`\u{1F3F4}[\u{E0020}-\u{E007E}]+\u{E007F}`,
  // Tasten wie 1️⃣
  String.raw`[0-9#*]\uFE0F?\u20E3`,
  // Zusammengesetzt, etwa Familien
  `${PICTURE}${STYLE}?(?:\\u200D${PICTURE}${STYLE}?)+`,
  // Zeichen wie © und ™ sind ohne Zusatz Text.
  `${PICTURE}${STYLE}`,
  String.raw`(?=${PICTURE})\p{Emoji_Presentation}`,
].join('|')

const EMOJI_COMMENT = new RegExp(String.raw`^\s*(?:(?:${EMOJI})\s*){1,3}$`, 'u')

/** Besteht der Text nur aus ein bis drei Emojis? */
export function isEmojiComment(text: string): boolean {
  return EMOJI_COMMENT.test(text)
}
