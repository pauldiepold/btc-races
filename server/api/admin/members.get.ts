import { db, schema } from 'hub:db'
import { asc, eq } from 'drizzle-orm'
import { requirePermission } from '~~/server/utils/auth'
import type { AdminMemberListItem } from '~~/shared/types/members'

export default defineEventHandler(async (event): Promise<AdminMemberListItem[]> => {
  await requirePermission(event, 'registrations.manage')

  const rows = await db
    .select({
      id: schema.users.id,
      firstName: schema.users.firstName,
      lastName: schema.users.lastName,
      email: schema.users.email,
      avatarSmall: schema.users.avatarSmall,
      birthday: schema.users.birthday,
      gender: schema.users.gender,
      hasLadvStartpass: schema.users.hasLadvStartpass,
    })
    .from(schema.users)
    .where(eq(schema.users.membershipStatus, 'active'))
    .orderBy(asc(schema.users.lastName), asc(schema.users.firstName))

  return rows.map(r => ({
    id: r.id,
    firstName: r.firstName,
    lastName: r.lastName,
    email: r.email,
    avatarUrl: r.avatarSmall ? `/api/avatar/${r.id}` : null,
    birthYear: r.birthday ? new Date(r.birthday).getFullYear() : null,
    gender: r.gender,
    hasLadvStartpass: r.hasLadvStartpass === 1,
  }))
})
