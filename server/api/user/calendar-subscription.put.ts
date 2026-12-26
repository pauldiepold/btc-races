import { db } from 'hub:db'
import { z } from 'zod'
import { saveCalendarSettings } from '~~/server/calendar'
import { parseBody } from '~~/server/utils/parse-body'
import { CALENDAR_LEVELS } from '~~/shared/utils/calendar/calendar-settings'

const level = z.enum(CALENDAR_LEVELS)

/** Nur die geänderten Einstellungen. */
const bodySchema = z.object({ competition: level, training: level, social: level, blocksTime: z.boolean() })
  .partial()
  .refine(settings => Object.keys(settings).length > 0, 'Keine Einstellung angegeben')

export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event)
  return saveCalendarSettings(db, user.id, await parseBody(event, bodySchema))
})
