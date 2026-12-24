/**
 * Wohin eine Taste in der Auswahl führt. `sizes` sind die Anzahlen je Gruppe, jede beginnt eine
 * neue Reihe; `from` und das Ergebnis zählen über alle Gruppen. `null`: Die Taste gehört nicht dazu.
 */
export function emojiGridTarget(sizes: readonly number[], columns: number, from: number, key: string): number | null {
  const last = sizes.reduce((sum, size) => sum + size, 0) - 1
  switch (key) {
    case 'ArrowLeft': return Math.max(from - 1, 0)
    case 'ArrowRight': return Math.min(from + 1, last)
    case 'Home': return 0
    case 'End': return last
    case 'ArrowUp':
    case 'ArrowDown': {
      const rows = gridRows(sizes, columns)
      const current = rows.findIndex(({ start, length }) => from < start + length)
      const next = rows[current + (key === 'ArrowDown' ? 1 : -1)]
      if (!next) return from
      const column = from - rows[current]!.start
      return next.start + Math.min(column, next.length - 1)
    }
    default: return null
  }
}

function gridRows(sizes: readonly number[], columns: number): { start: number, length: number }[] {
  let start = 0
  return sizes.flatMap((size) => {
    const rows = Array.from({ length: Math.ceil(size / columns) }, (_, row) => ({
      start: start + row * columns,
      length: Math.min(columns, size - row * columns),
    }))
    start += size
    return rows
  })
}
