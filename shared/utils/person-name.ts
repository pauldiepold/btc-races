/** Voller Name, soweit bekannt, sonst „Unbekannt“. */
export function personName({ firstName, lastName }: { firstName: string | null, lastName: string | null }): string {
  return [firstName, lastName].filter(Boolean).join(' ') || 'Unbekannt'
}
