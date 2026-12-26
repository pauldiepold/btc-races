import { can, type Permission } from '~~/shared/utils/member/permissions'

type SessionEvent = Parameters<typeof requireUserSession>[0]

const forbidden = () => createError({ statusCode: 403, statusMessage: 'Keine Berechtigung.' })

export async function requirePermission(event: SessionEvent, permission: Permission) {
  const session = await requireUserSession(event)
  if (!can(session.user, permission)) throw forbidden()
  return session
}

/** Der Besitzer darf immer, alle anderen brauchen das Recht. */
export async function requireOwnerOrPermission(event: SessionEvent, ownerId: number | null, permission: Permission) {
  const session = await requireUserSession(event)
  if (session.user.id !== ownerId && !can(session.user, permission)) throw forbidden()
  return session
}
