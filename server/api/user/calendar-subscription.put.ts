import { db } from 'hub:db'
import { z } from 'zod'
import { saveCalendarSelection } from '~~/server/calendar'
import { parseBody } from '~~/server/utils/parse-body'
import { CALENDAR_LEVELS } from '~~/shared/utils/calendar-selection'
import { EVENT_CATEGORIES } from '~~/shared/utils/registration'

/** Nur die geänderten Event-Arten. */
const bodySchema = z.partialRecord(z.enum(EVENT_CATEGORIES), z.enum(CALENDAR_LEVELS))
  .refine(selection => Object.keys(selection).length > 0, 'Keine Auswahl angegeben')

export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event)
  return saveCalendarSelection(db, user.id, await parseBody(event, bodySchema))
})
