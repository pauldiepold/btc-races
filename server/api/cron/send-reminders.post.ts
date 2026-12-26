import { db } from 'hub:db'
import { sendDueReminders } from '~~/server/notifications/reminders'
import { requireCronAuth } from '~~/server/utils/cron-auth'
import { berlinDay } from '~~/shared/utils/event/deadlines'

export default defineEventHandler(async (event) => {
  requireCronAuth(event)

  const now = new Date()
  const results = await sendDueReminders(db, { now, siteUrl: useRuntimeConfig(event).public.siteUrl })

  return {
    date: berlinDay(now),
    results,
    summary: {
      total: results.length,
      created: results.filter(r => r.status === 'created').length,
      skipped: results.filter(r => r.status === 'skipped').length,
      errors: results.filter(r => r.status === 'error').length,
    },
  }
})
