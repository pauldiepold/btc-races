/** Bausteine für `parse` und `toQuery` eines Listenfilters. Welche Parameter es gibt, weiß jeder Filter selbst. */

/** Wert eines Query-Parameters, wie ihn Vue Router liefert. */
export type QueryValue = string | null | undefined | (string | null)[]

/** Steht ein Parameter mehrfach in der Adresse, zählt der erste. */
export const firstQueryValue = (value: QueryValue) => (Array.isArray(value) ? value[0] : value) || null

/** Name in der Adresse → Wert im Filter. Unbekanntes entfällt. */
export function readQueryName<T>(values: Record<string, T>, value: QueryValue): T | null {
  const name = firstQueryValue(value)
  return name !== null && Object.hasOwn(values, name) ? values[name]! : null
}

/** Gegenstück zu `readQueryName`. */
export function writeQueryName<T>(values: Record<string, T>, value: T | null): string | undefined {
  return Object.keys(values).find(name => values[name] === value)
}

/** Nur die Parameter, die gesetzt sind. */
export function compactQuery(query: Record<string, string | null | undefined>): Record<string, string> {
  return Object.fromEntries(Object.entries(query).filter((entry): entry is [string, string] => !!entry[1]))
}
