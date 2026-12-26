import { randomBytes } from 'node:crypto'
import { and, eq, gt } from 'drizzle-orm'
import type { User } from '#auth-utils'
import type { db as hubDb } from 'hub:db'
import * as schema from '~~/server/db/schema'
import { memberAccess } from './roles'
import { isSessionUserAllowed } from './session-access'

type AppDb = typeof hubDb
type Member = typeof schema.users.$inferSelect

/** So lange gilt ein Login-Link. */
export const LOGIN_LINK_MINUTES = 15

export type NewLoginLinkResult
  = | { status: 'created', token: string, member: Member }
    /** Zu der Adresse gibt es kein Mitglied. */
    | { status: 'unknown' }
    /** Das Mitglied gibt es, seine Mitgliedschaft ist nicht aktiv. */
    | { status: 'inactive' }

export type LoginLinkResult
  = | { status: 'valid', user: User }
    /** Abgelaufen, schon benutzt oder erfunden. */
    | { status: 'expired' }
    /** Der Link gilt, die Mitgliedschaft nicht mehr. */
    | { status: 'inactive' }

/** Was von einem Mitglied in der Session steht. */
function toSessionUser(member: Member): User {
  return {
    id: member.id,
    email: member.email,
    firstName: member.firstName ?? '',
    lastName: member.lastName ?? '',
    ...memberAccess(member),
    sections: member.sections ?? [],
    avatarUrl: member.avatarSmall ? `/api/avatar/${member.id}` : null,
    hasLadvStartpass: member.hasLadvStartpass === 1,
    birthYear: member.birthday ? new Date(member.birthday).getFullYear() : null,
    gender: member.gender ?? null,
  }
}

/** Die Adresse aus der E-Mail. `redirect` muss durch `safeRedirectPath` gegangen sein. */
export function loginLinkUrl(origin: string, token: string, { redirect, claimId }: { redirect?: string, claimId?: string }): string {
  const url = `${origin}/magic-link/${token}`
  const params = new URLSearchParams()
  if (redirect) params.set('redirect', redirect)
  if (claimId) params.set('claim', claimId)
  return params.size > 0 ? `${url}?${params.toString()}` : url
}

/**
 * Legt einen Login-Link an, aber nur für aktive Mitglieder. Dass `inactive` verrät, dass es die
 * Adresse gibt, ist gewollt: Die Betroffenen sollen wissen, warum der Login nicht geht.
 */
export async function createLoginLink(db: AppDb, email: string): Promise<NewLoginLinkResult> {
  const { authTokens, users } = schema

  const member = await db.query.users.findFirst({ where: eq(users.email, email.toLowerCase()) })
  if (!member) return { status: 'unknown' }
  if (!isSessionUserAllowed(member.membershipStatus)) return { status: 'inactive' }

  const token = randomBytes(16).toString('base64url')
  const expiresAt = new Date(Date.now() + LOGIN_LINK_MINUTES * 60 * 1000)
  await db.insert(authTokens).values({ token, userId: member.id, expiresAt })
  return { status: 'created', token, member }
}

/**
 * Prüft den Login-Link und verbraucht ihn, wenn er gilt. Abgelaufen, schon benutzt und erfunden
 * lassen sich nicht unterscheiden: Benutzte Links stehen nicht mehr in der Datenbank.
 */
export async function redeemLoginLink(db: AppDb, token: string): Promise<LoginLinkResult> {
  const { authTokens, users } = schema

  const link = await db.query.authTokens.findFirst({
    where: and(eq(authTokens.token, token), gt(authTokens.expiresAt, new Date())),
  })
  if (!link) return { status: 'expired' }

  const member = await db.query.users.findFirst({ where: eq(users.id, link.userId) })
  if (!member) return { status: 'expired' }
  if (!isSessionUserAllowed(member.membershipStatus)) return { status: 'inactive' }

  // Erst das Löschen entscheidet: Zweimal gleichzeitig geöffnet, gilt der Link nur einmal.
  const [used] = await db.delete(authTokens).where(eq(authTokens.token, token)).returning({ token: authTokens.token })
  if (!used) return { status: 'expired' }

  // Der Link ist verbraucht: Scheitert nur dieser Eintrag, darf das den Login nicht kosten.
  try {
    await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, member.id))
  }
  catch (error) {
    console.error(`[login] lastLoginAt not saved for user ${member.id}:`, error)
  }
  return { status: 'valid', user: toSessionUser(member) }
}
