import type { ThreadActor } from '~~/server/threads'

/** Mitglied ohne Rolle. */
export function selfActor(userId: number): ThreadActor {
  return { userId, roles: [], isSuperuser: false }
}

export function boardActor(userId: number): ThreadActor {
  return { userId, roles: ['board'], isSuperuser: false }
}

export function coachActor(userId: number): ThreadActor {
  return { userId, roles: ['coach'], isSuperuser: false }
}
