import { db } from 'hub:db'
import { z } from 'zod'
import { setMemberRoles } from '~~/server/members/roles'
import { requirePermission } from '~~/server/utils/auth'
import { parseBody } from '~~/server/utils/parse-body'
import { requireNumericIdParam } from '~~/server/utils/route-params'
import { CLUB_ROLES } from '~~/shared/utils/member/permissions'

const bodySchema = z.object({
  /** Leer: nur Mitglied. `null`: wieder aus Campai. */
  roles: z.array(z.enum(CLUB_ROLES)).nullable(),
})

export default defineEventHandler(async (event) => {
  await requirePermission(event, 'members.assign-roles')
  const id = requireNumericIdParam(event, 'Mitglieds-ID')
  const { roles } = await parseBody(event, bodySchema)

  if (!await setMemberRoles(db, id, roles)) {
    throw createError({ statusCode: 404, statusMessage: 'Mitglied nicht gefunden' })
  }
  return { success: true }
})
