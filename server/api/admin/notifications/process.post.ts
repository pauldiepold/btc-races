import { db } from 'hub:db'
import { processQueue } from '~~/server/notifications/process'
import { sendDelivery } from '~~/server/notifications/service'
import { requireSuperuser } from '~~/server/utils/auth'

export default defineEventHandler(async (event) => {
  await requireSuperuser(event)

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
