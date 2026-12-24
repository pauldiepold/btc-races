import { db } from 'hub:db'
import { getSystemStatus } from '~~/server/system/status'
import { requireAdmin } from '~~/server/utils/auth'

export default defineEventHandler(async (event) => {
  const { user } = await requireAdmin(event)
  return getSystemStatus(db, { isSuperuser: user.role === 'superuser' })
})
