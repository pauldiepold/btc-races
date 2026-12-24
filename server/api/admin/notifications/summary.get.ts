import { db } from 'hub:db'
import { getNotificationSummary } from '~~/server/notifications/job-overview'
import { requireSuperuser } from '~~/server/utils/auth'

export default defineEventHandler(async (event) => {
  await requireSuperuser(event)
  return getNotificationSummary(db, new Date())
})
