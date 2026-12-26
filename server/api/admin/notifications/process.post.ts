import { db } from 'hub:db'
import { processQueue } from '~~/server/notifications/process'
import { sendDelivery } from '~~/server/notifications/service'
import { requirePermission } from '~~/server/utils/auth'

export default defineEventHandler(async (event) => {
  await requirePermission(event, 'notifications.manage')

  try {
    const result = await processQueue(db, { sendDelivery })
    return result
  }
  catch (error) {
    throw createError({
      statusCode: 500,
      statusMessage: 'Queue-Verarbeitung fehlgeschlagen.',
      data: {
        message: error instanceof Error ? error.message : String(error),
      },
    })
  }
})
