import { db } from 'hub:db'
import { resetCalendarLink } from '~~/server/calendar'

export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event)
  return resetCalendarLink(db, user.id)
})
