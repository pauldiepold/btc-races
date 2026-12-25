import { db } from 'hub:db'
import { openCalendarSubscription } from '~~/server/calendar'

export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event)
  return openCalendarSubscription(db, user.id)
})
