import { db } from 'hub:db'
import { getMemberAdminOverview } from '~~/server/members/admin-overview'
import { requirePermission } from '~~/server/utils/auth'

export default defineEventHandler(async (event) => {
  await requirePermission(event, 'members.view')
  return getMemberAdminOverview(db, new Date())
})
