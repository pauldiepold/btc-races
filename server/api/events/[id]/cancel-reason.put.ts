import { db } from 'hub:db'
import { z } from 'zod'
import { requireOwnerOrAdmin } from '~~/server/utils/auth'
import { loadEventOrThrow } from '~~/server/utils/load-entity'
import { parseBody } from '~~/server/utils/parse-body'
import { requireEventIdParam } from '~~/server/utils/route-params'
import { actorFromSession, changeCancelReason, withEventErrorMapping } from '~~/server/events'
import { CANCEL_REASON_MAX_LENGTH } from '~~/shared/utils/cancel-reason'

const cancelReasonSchema = z.object({
  /** Leer entfernt den Grund. */
  reason: z.string().trim().max(CANCEL_REASON_MAX_LENGTH, `Grund darf höchstens ${CANCEL_REASON_MAX_LENGTH} Zeichen lang sein`),
})

export default defineEventHandler(async (event) => {
  const id = requireEventIdParam(event)
  const dbEvent = await loadEventOrThrow(id)
  const session = await requireOwnerOrAdmin(event, dbEvent.createdBy ?? 0)

  const { reason } = await parseBody(event, cancelReasonSchema)
  const actor = actorFromSession(session)

  await withEventErrorMapping(() => changeCancelReason(id, actor, reason, { db }))

  return { id: encodeEventId(id) }
})
