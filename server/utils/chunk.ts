/**
 * Blockgröße für ID-Listen in `inArray()`. D1 erlaubt höchstens 100 gebundene
 * Parameter je Abfrage; der Rest bleibt für weitere Bedingungen (Status usw.).
 */
export const IN_ARRAY_CHUNK_SIZE = 90

export function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = []
  for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size))
  return chunks
}
