import type { UserSessionRequired } from '#auth-utils'
import type { ThreadActor } from '~~/shared/utils/thread-rules'

export type { ThreadActor } from '~~/shared/utils/thread-rules'

/**
 * Leitet den Aktor aus der Session ab.
 */
export function actorFromSession({ user }: UserSessionRequired): ThreadActor {
  return { userId: user.id, roles: user.roles, isSuperuser: user.isSuperuser }
}
