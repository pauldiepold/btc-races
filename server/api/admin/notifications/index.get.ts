import { db } from 'hub:db'
import { z } from 'zod'
import { listNotificationJobs } from '~~/server/notifications/job-overview'
import { requirePermission } from '~~/server/utils/auth'
import type { NotificationType } from '~~/shared/types/notifications'
import { NOTIFICATION_TYPE_LABELS } from '~~/shared/utils/notification/notification-job-list'

const querySchema = z.object({
  state: z.enum(['waiting', 'failed']).nullable().default(null),
  type: z.enum(Object.keys(NOTIFICATION_TYPE_LABELS) as [NotificationType, ...NotificationType[]]).nullable().default(null),
  limit: z.coerce.number().int().positive().default(20),
})

export default defineEventHandler(async (event) => {
  await requirePermission(event, 'notifications.manage')

  const query = querySchema.safeParse(getQuery(event))
  if (!query.success) {
    throw createError({ statusCode: 400, statusMessage: query.error.issues[0]?.message ?? 'Ungültige Query' })
  }
  return listNotificationJobs(db, query.data)
})
