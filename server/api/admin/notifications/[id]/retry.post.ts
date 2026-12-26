import { db } from 'hub:db'
import { retryJob } from '~~/server/notifications/process'
import { requirePermission } from '~~/server/utils/auth'
import { requireNumericIdParam } from '~~/server/utils/route-params'

/**
 * Admin-Retry: Endgültig gescheiterte Zustellungen gehen beim nächsten Queue-Lauf erneut
 * raus, bereits gesendete nie.
 */
export default defineEventHandler(async (event) => {
  await requirePermission(event, 'notifications.manage')
  const id = requireNumericIdParam(event, 'Job-ID')

  const found = await retryJob(db, id)
  if (!found) {
    throw createError({ statusCode: 404, statusMessage: 'Job nicht gefunden' })
  }

  return { id }
})
