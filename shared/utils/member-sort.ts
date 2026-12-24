export type MemberSortField
  = | 'name'
    | 'lastLoginAt'
    | 'lastSyncedAt'
    | 'registrationCount'
    | 'pushDeviceCount'

export type SortDirection = 'asc' | 'desc'

/** Sortierungen in der Reihenfolge der Auswahl, mit dem Text zu jeder Richtung. `name` ist der Wert in der Adresse. */
export const MEMBER_SORTS: readonly ({ value: MemberSortField, name: string, label: string } & Record<SortDirection, string>)[] = [
  { value: 'name', name: 'name', label: 'Name', asc: 'A bis Z', desc: 'Z bis A' },
  { value: 'lastLoginAt', name: 'login', label: 'Letzter Login', asc: 'Älteste zuerst', desc: 'Neueste zuerst' },
  { value: 'registrationCount', name: 'anmeldungen', label: 'Anmeldungen', asc: 'Wenigste zuerst', desc: 'Meiste zuerst' },
  { value: 'pushDeviceCount', name: 'push', label: 'Push-Geräte', asc: 'Wenigste zuerst', desc: 'Meiste zuerst' },
  { value: 'lastSyncedAt', name: 'sync', label: 'Letzter Sync', asc: 'Älteste zuerst', desc: 'Neueste zuerst' },
]

/** Strukturelle Mindestform, die zum Sortieren reicht. */
export type SortableMember = {
  firstName: string | null
  lastName: string | null
  lastLoginAt: string | null
  lastSyncedAt: string | null
  registrationCount: number
  pushDeviceCount: number
}

/**
 * Ein `null`-Datum (z. B. „noch nie eingeloggt") zählt als ältester denkbarer
 * Zeitpunkt (−∞). Aufsteigend landet es damit oben, absteigend unten.
 */
function dateValue(iso: string | null): number {
  return iso ? new Date(iso).getTime() : -Infinity
}

function fullName(m: SortableMember): string {
  return `${m.lastName ?? ''} ${m.firstName ?? ''}`.trim()
}

function compare(a: SortableMember, b: SortableMember, field: MemberSortField): number {
  switch (field) {
    case 'name':
      return fullName(a).localeCompare(fullName(b), 'de', { sensitivity: 'base' })
    case 'lastLoginAt':
    case 'lastSyncedAt':
      return dateValue(a[field]) - dateValue(b[field])
    case 'registrationCount':
    case 'pushDeviceCount':
      return a[field] - b[field]
  }
}

export function sortMembers<T extends SortableMember>(
  items: T[],
  field: MemberSortField,
  direction: SortDirection,
): T[] {
  const dir = direction === 'asc' ? 1 : -1
  return [...items].sort((a, b) => dir * compare(a, b, field))
}
