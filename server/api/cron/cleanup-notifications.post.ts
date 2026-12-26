import { db } from 'hub:db'
import { cleanupNotifications } from '~~/server/notifications/cleanup'
import { requireCronAuth } from '~~/server/utils/cron-auth'

export default defineEventHandler((event) => {
  requireCronAuth(event)
  return cleanupNotifications(db)
})
