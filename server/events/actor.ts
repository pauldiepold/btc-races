import type { UserSessionRequired } from '#auth-utils'
import { can } from '~~/shared/utils/member/permissions'

export type EventActor
  = | { kind: 'self', userId: number }
    | { kind: 'admin', userId: number, canSetPriority: boolean }

export function selfActor(session: UserSessionRequired): EventActor {
  return { kind: 'self', userId: session.user.id }
}

export function adminActor(session: UserSessionRequired): EventActor {
  return { kind: 'admin', userId: session.user.id, canSetPriority: can(session.user, 'events.set-priority') }
}

export function actorFromSession(session: UserSessionRequired): EventActor {
  if (can(session.user, 'events.edit-any')) return adminActor(session)
  return { kind: 'self', userId: session.user.id }
}
