import { db } from 'hub:db'
import { z } from 'zod'
import { requireOwnerOrPermission } from '~~/server/utils/auth'
import { cancelReasonField } from '~~/server/utils/cancel-reason-field'
import { loadEventOrThrow } from '~~/server/utils/load-entity'
import { parseBody } from '~~/server/utils/parse-body'
import { requireEventIdParam } from '~~/server/utils/route-params'
import { actorFromSession, cancelEvent, withEventErrorMapping } from '~~/server/events'

const cancelEventSchema = z.object({
  reason: cancelReasonField.optional(),
}).optional()

export default defineEventHandler(async (event) => {
  const id = requireEventIdParam(event)
  const dbEvent = await loadEventOrThrow(id)
  const session = await requireOwnerOrPermission(event, dbEvent.createdBy, 'events.edit-any')

  const body = await parseBody(event, cancelEventSchema)
  const actor = actorFromSession(session)

  await withEventErrorMapping(() => cancelEvent(id, actor, { db }, body?.reason))

  return { id: encodeEventId(id) }
})
