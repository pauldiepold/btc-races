import { db } from 'hub:db'
import { requirePermission } from '~~/server/utils/auth'
import { loadEventOrThrow } from '~~/server/utils/load-entity'
import { requireEventIdParam } from '~~/server/utils/route-params'
import { LadvService } from '~~/server/external-apis/ladv/ladv.service'
import { syncEventFromLadv, withEventErrorMapping } from '~~/server/events'
import { eventTypeCapabilities } from '~~/shared/utils/event/event-types/capabilities'

export default defineEventHandler(async (event) => {
  await requirePermission(event, 'system.sync')
  const id = requireEventIdParam(event)
  const dbEvent = await loadEventOrThrow(id)

  if (eventTypeCapabilities[dbEvent.type].source !== 'ladv') {
    throw createError({ statusCode: 400, statusMessage: 'Dieser Event-Typ wird nicht über LADV gepflegt' })
  }

  const source = new LadvService()
  const result = await withEventErrorMapping(() => syncEventFromLadv(dbEvent, source, { db }))

  return {
    id: encodeEventId(result.id),
    ladvDataChanged: result.ladvDataChanged,
    cancelled: result.cancelled,
  }
})
