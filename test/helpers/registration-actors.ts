import type { Actor } from '~~/server/registration'

export function selfActor(userId: number, hasLadvStartpass = false): Actor {
  return { kind: 'self', userId, hasLadvStartpass }
}

export function adminActor(userId: number): Actor {
  return { kind: 'admin', userId }
}
