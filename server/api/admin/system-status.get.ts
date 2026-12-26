import { db } from 'hub:db'
import { getSystemStatus } from '~~/server/system/status'
import { requirePermission } from '~~/server/utils/auth'
import { can } from '~~/shared/utils/member/permissions'

export default defineEventHandler(async (event) => {
  const { user } = await requirePermission(event, 'system.sync')
  return getSystemStatus(db, { isSuperuser: can(user, 'system.maintain') })
})
