import { db } from 'hub:db'
import { z } from 'zod'
import { listEvents } from '~~/server/events'
import { EVENT_CATEGORIES } from '~~/shared/utils/registration'

const querySchema = z.object({
  category: z.enum(EVENT_CATEGORIES).optional(),
  timeRange: z.enum(['upcoming', 'past', 'all']).optional(),
})

export default defineEventHandler(async (event) => {
  const session = await getUserSession(event)

  const params = querySchema.safeParse(getQuery(event))
  if (!params.success) {
    throw createError({ statusCode: 400, statusMessage: 'Ungültige Query-Parameter' })
  }

  const viewer = session.user ? { userId: session.user.id, role: session.user.role } : null

  return listEvents(db, { viewer, ...params.data })
})
