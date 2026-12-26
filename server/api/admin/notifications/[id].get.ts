import { db } from 'hub:db'
import { getNotificationJob } from '~~/server/notifications/job-overview'
import { requirePermission } from '~~/server/utils/auth'
import { requireNumericIdParam } from '~~/server/utils/route-params'

export default defineEventHandler(async (event) => {
  await requirePermission(event, 'notifications.manage')
  const job = await getNotificationJob(db, requireNumericIdParam(event, 'Job-ID'))
  if (!job) throw createError({ statusCode: 404, statusMessage: 'Versand nicht gefunden' })
  return job
})
