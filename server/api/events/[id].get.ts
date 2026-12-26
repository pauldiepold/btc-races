import { db } from 'hub:db'
import { loadEventDetail } from '~~/server/events'
import { loadEventOrThrow } from '~~/server/utils/load-entity'
import { requireEventIdParam } from '~~/server/utils/route-params'
import type { EventResponse } from '~~/shared/types/events'

export default defineEventHandler(async (event): Promise<EventResponse> => {
  const session = await getUserSession(event)
  const dbEvent = await loadEventOrThrow(requireEventIdParam(event))

  const viewer = session.user ? { userId: session.user.id, roles: session.user.roles, isSuperuser: session.user.isSuperuser } : null

  return loadEventDetail(db, dbEvent, viewer)
})
