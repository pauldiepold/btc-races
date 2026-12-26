import { db } from 'hub:db'
import { z } from 'zod'
import { listEvents } from '~~/server/events'
import type { EventListTimeRange } from '~~/shared/types/events'

const querySchema = z.object({
  timeRange: z.enum(['upcoming', 'past'] as const satisfies readonly EventListTimeRange[]).optional(),
})

export default defineEventHandler(async (event) => {
  const session = await getUserSession(event)

  const params = querySchema.safeParse(getQuery(event))
  if (!params.success) {
    throw createError({ statusCode: 400, statusMessage: 'Ungültige Query-Parameter' })
  }

  const viewer = session.user ? { userId: session.user.id, roles: session.user.roles, isSuperuser: session.user.isSuperuser } : null

  return listEvents(db, { viewer, ...params.data })
})
