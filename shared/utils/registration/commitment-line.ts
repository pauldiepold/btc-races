import type { Commitment } from '../../types/events'
import { personNames } from '../member/person-names'

type Person = Pick<Commitment, 'userId' | 'firstName' | 'lastName'>

/**
 * Zeile im Verlauf: „Sascha, Noa“ und „3 weitere“ „sind dabei“. In Teilen, weil die Namen
 * hervorgehoben sind; zwischen `names` und `last` steht „und“.
 */
export function commitmentLine(people: readonly Person[], ownUserId: number | null): { names: string, last: string | null, predicate: string } {
  const own = people.some(p => p.userId === ownUserId)
  const several = people.length > 1
  const verb = own ? (several ? 'seid' : 'bist') : (several ? 'sind' : 'ist')
  return { ...(personNames(people, ownUserId) ?? { names: '', last: null }), predicate: `${verb} dabei` }
}
