import { db } from 'hub:db'
import { getNotificationSummary } from '~~/server/notifications/job-overview'
import { requirePermission } from '~~/server/utils/auth'

export default defineEventHandler(async (event) => {
  await requirePermission(event, 'notifications.manage')
  return getNotificationSummary(db, new Date())
})
