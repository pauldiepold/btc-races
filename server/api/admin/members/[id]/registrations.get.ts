import { db } from 'hub:db'
import { getMemberRegistrations } from '~~/server/members/admin-overview'
import { requirePermission } from '~~/server/utils/auth'
import { requireNumericIdParam } from '~~/server/utils/route-params'

export default defineEventHandler(async (event) => {
  await requirePermission(event, 'members.view')
  const userId = requireNumericIdParam(event, 'Member')
  return getMemberRegistrations(db, userId)
})
