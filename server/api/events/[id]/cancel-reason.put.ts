import { db } from 'hub:db'
import { z } from 'zod'
import { requireOwnerOrPermission } from '~~/server/utils/auth'
import { cancelReasonField } from '~~/server/utils/cancel-reason-field'
import { loadEventOrThrow } from '~~/server/utils/load-entity'
import { parseBody } from '~~/server/utils/parse-body'
import { requireEventIdParam } from '~~/server/utils/route-params'
import { actorFromSession, changeCancelReason, withEventErrorMapping } from '~~/server/events'

const cancelReasonSchema = z.object({
  /** Leer entfernt den Grund. */
  reason: cancelReasonField,
})

export default defineEventHandler(async (event) => {
  const id = requireEventIdParam(event)
  const dbEvent = await loadEventOrThrow(id)
  const session = await requireOwnerOrPermission(event, dbEvent.createdBy, 'events.edit-any')

  const { reason } = await parseBody(event, cancelReasonSchema)
  const actor = actorFromSession(session)

  await withEventErrorMapping(() => changeCancelReason(id, actor, reason, { db }))

  return { id: encodeEventId(id) }
})
