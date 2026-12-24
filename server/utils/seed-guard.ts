import type { H3Event } from 'h3'

/** Der Seed leert die Datenbank und ist deshalb auf dem Live-Deployment gesperrt. */
export function requireSeedAllowed(event: H3Event): void {
  if (useRuntimeConfig(event).public.isLive) {
    throw createError({ statusCode: 403, statusMessage: 'Seed im Live-Deployment nicht erlaubt' })
  }
}
