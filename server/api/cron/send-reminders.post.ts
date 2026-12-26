import { db } from 'hub:db'
import { sendMorningNotifications } from '~~/server/notifications/morning-run'
import { requireCronAuth } from '~~/server/utils/cron-auth'
import { berlinDay } from '~~/shared/utils/event/deadlines'

export default defineEventHandler(async (event) => {
  requireCronAuth(event)

  const now = new Date()
  const { reminders: results, ladvTodos } = await sendMorningNotifications(db, { now, siteUrl: useRuntimeConfig(event).public.siteUrl })

  return {
    date: berlinDay(now),
    results,
    ladvTodos,
    summary: {
      total: results.length,
      created: results.filter(r => r.status === 'created').length,
      skipped: results.filter(r => r.status === 'skipped').length,
      errors: results.filter(r => r.status === 'error').length,
    },
  }
})
