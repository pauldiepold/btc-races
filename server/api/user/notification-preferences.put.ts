import { db } from 'hub:db'
import { z } from 'zod'
import { savePreferences } from '~~/server/notifications/preferences'
import { NOTIFICATION_TYPES } from '~~/server/notifications/registry'
import { parseBody } from '~~/server/utils/parse-body'

const bodySchema = z.object({
  preferences: z.array(z.object({
    type: z.enum(NOTIFICATION_TYPES),
    channel: z.enum(['email', 'push']),
    enabled: z.boolean(),
  })).min(1),
})

export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event)
  const { preferences } = await parseBody(event, bodySchema)

  return savePreferences(db, { userId: user.id, isCoach: user.roles.includes('coach') }, preferences)
})
