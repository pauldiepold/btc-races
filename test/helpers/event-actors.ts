import type { EventActor } from '~~/server/events'

export function selfActor(userId: number): EventActor {
  return { kind: 'self', userId }
}

export function adminActor(userId: number, canSetPriority = true): EventActor {
  return { kind: 'admin', userId, canSetPriority }
}
