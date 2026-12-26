import type { RegistrationStatus } from './registration'

/** „Person anmelden“: Wen ein Coach im ersten Schritt findet und auswählen kann. */

export interface SearchableMember {
  id: number
  firstName: string | null
  lastName: string | null
  email: string
  hasLadvStartpass: boolean
}

export interface MemberCandidate<M> {
  member: M
  name: string
  /** Warum sich die Person nicht auswählen lässt; `null`, wenn sie es tut. */
  blocked: 'registered' | 'no-startpass' | null
  /** Die abgemeldete Anmeldung wird wiederbelebt. */
  reactivates: boolean
}

export function memberCandidates<M extends SearchableMember>(
  members: readonly M[],
  { query, registrations, needsStartpass }: {
    query: string
    /** Anmeldungen des Events, auch abgemeldete. */
    registrations: readonly { userId: number, status: RegistrationStatus }[]
    /** Ohne LADV-Startpass keine Anmeldung. */
    needsStartpass: boolean
  },
): MemberCandidate<M>[] {
  const search = query.trim().toLowerCase()
  const statuses = new Map(registrations.map(r => [r.userId, r.status]))

  return members
    .filter(m => `${m.firstName ?? ''} ${m.lastName ?? ''} ${m.email}`.toLowerCase().includes(search))
    .map((member) => {
      const status = statuses.get(member.id)
      const blocked: MemberCandidate<M>['blocked'] = needsStartpass && !member.hasLadvStartpass
        ? 'no-startpass'
        : status && status !== 'canceled' ? 'registered' : null
      return { member, name: displayName(member), blocked, reactivates: !blocked && status === 'canceled' }
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'de'))
}

function displayName({ firstName, lastName, email }: SearchableMember) {
  return `${firstName ?? ''} ${lastName ?? ''}`.trim() || email
}
