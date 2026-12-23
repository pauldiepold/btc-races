import type { UserSessionRequired } from '#auth-utils'
import { actorKind, type ThreadActor } from '~~/shared/utils/thread-rules'

export type { ActorKind, ThreadActor } from '~~/shared/utils/thread-rules'

/**
 * Leitet den Aktor aus der Session ab. Die Unterscheidung admin vs. superuser ist
 * HTTP-Auth-Concern und bleibt draußen.
 */
export function actorFromSession({ user }: UserSessionRequired): ThreadActor {
  return { kind: actorKind(user.role), userId: user.id }
}
