/**
 * Teile einer Adresse, so wie der Router sie vergleicht: Er ignoriert Groß- und Kleinschreibung
 * und den Schrägstrich am Ende.
 */
export function pathSegments(path: string): string[] {
  return (path.split(/[?#]/)[0] ?? '').toLowerCase().split('/').filter(Boolean)
}
