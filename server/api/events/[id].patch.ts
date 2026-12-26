import { db } from 'hub:db'
import { z } from 'zod'
import { requireOwnerOrPermission } from '~~/server/utils/auth'
import { loadEventOrThrow } from '~~/server/utils/load-entity'
import { parseBody } from '~~/server/utils/parse-body'
import { requireEventIdParam } from '~~/server/utils/route-params'
import { actorFromSession, applyEventPatch, withEventErrorMapping } from '~~/server/events'
import { can } from '~~/shared/utils/member/permissions'

const patchEventSchema = z.object({
  name: z.string().min(1, 'Name ist erforderlich').optional(),
  date: z.string().date().optional().nullable(),
  endDate: z.string().date().optional().nullable(),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Ungültiges Format, erwartet HH:MM').optional().nullable(),
  duration: z.number().int().positive().optional().nullable(),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, 'Ungültiges Format, erwartet HH:MM').optional(),
  location: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  registrationDeadline: z.string().date().optional().nullable(),
  announcementLink: z.string().url('Ungültige URL').optional().nullable(),
  raceType: z.enum(['track', 'road', 'trail']).optional().nullable(),
  championshipType: z.enum(['none', 'bbm', 'ndm', 'dm']).optional().nullable(),
  priority: z.enum(['A', 'B', 'C']).optional().nullable(),
  suppressNotification: z.boolean().optional(),
})

export default defineEventHandler(async (event) => {
  const id = requireEventIdParam(event)
  const dbEvent = await loadEventOrThrow(id)
  const session = await requireOwnerOrPermission(event, dbEvent.createdBy, 'events.edit-any')

  const data = await parseBody(event, patchEventSchema)
  const { suppressNotification, ...patch } = data

  const actor = actorFromSession(session)
  const silent = suppressNotification === true && can(session.user, 'events.edit-silently')

  await withEventErrorMapping(() => applyEventPatch(id, patch, actor, { db }, { silent }))

  return { id: encodeEventId(id) }
})
