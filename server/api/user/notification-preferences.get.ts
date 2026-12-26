import { buildPreferencesResponse } from '~~/server/notifications/preferences'

export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event)
  const userId = session.user.id
  const isCoach = session.user.roles.includes('coach')

  return buildPreferencesResponse(userId, isCoach)
})
