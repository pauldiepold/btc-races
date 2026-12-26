import { db } from 'hub:db'
import { loadPreferences } from '~~/server/notifications/preferences'

export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event)

  return loadPreferences(db, { userId: user.id, isCoach: user.roles.includes('coach') })
})
