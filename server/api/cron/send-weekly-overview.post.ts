import { db } from 'hub:db'
import { sendWeeklyOverview } from '~~/server/notifications/weekly-overview'
import { requireCronAuth } from '~~/server/utils/cron-auth'

export default defineEventHandler((event) => {
  requireCronAuth(event)

  return sendWeeklyOverview(db, { siteUrl: useRuntimeConfig(event).public.siteUrl })
})
