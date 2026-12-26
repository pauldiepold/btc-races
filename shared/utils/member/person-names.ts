import { ownFirst } from '../registration/registration-list'

type NamedPerson = { userId: number, firstName: string | null, lastName: string | null }

/** So viele Personen werden höchstens alle beim Namen genannt. */
const MAX_NAMES = 3

/**
 * Personen beim Vornamen, man selbst zuerst als „Du“: bis drei alle, darüber zwei und
 * „12 weitere“. „1 weitere“ kommt so nie vor. `last` steht hinter dem „und“.
 */
export function personNames(people: readonly NamedPerson[], ownUserId: number | null): { names: string, last: string | null } | null {
  const names = ownFirst(people, ownUserId).map(p => p.userId === ownUserId ? 'Du' : p.firstName || p.lastName || 'Unbekannt')
  if (!names.length) return null
  const shown = names.length > MAX_NAMES ? [...names.slice(0, 2), `${names.length - 2} weitere`] : names
  if (shown.length === 1) return { names: shown[0]!, last: null }
  return { names: shown.slice(0, -1).join(', '), last: shown.at(-1)! }
}
