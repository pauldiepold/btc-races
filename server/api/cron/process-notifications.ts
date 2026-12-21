import { db } from 'hub:db'
import { processQueue } from '~~/server/notifications/process'
import { sendDelivery } from '~~/server/notifications/service'
import { requireCronAuth } from '~~/server/utils/cron-auth'

export default defineEventHandler(async (event) => {
  requireCronAuth(event)
  return await processQueue(db, { sendDelivery })
})
