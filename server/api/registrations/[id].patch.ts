import { db } from 'hub:db'
import { z } from 'zod'
import {
  actorFromSession,
  changeRegistrationStatus,
  updateRegistrationNotes,
  withRegistrationErrorMapping,
} from '~~/server/registration'
import { parseBody } from '~~/server/utils/parse-body'
import { requireNumericIdParam } from '~~/server/utils/route-params'

const bodySchema = z.object({
  status: z.enum(['registered', 'canceled', 'maybe', 'yes', 'no']).optional(),
  notes: z.string().nullable().optional(),
})

export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event)
  const id = requireNumericIdParam(event, 'Anmeldungs-ID')

  const { status, notes } = await parseBody(event, bodySchema)

  const actor = actorFromSession(session)

  const deps = { db }

  return withRegistrationErrorMapping(async () => {
    let statusChanged = false

    if (status !== undefined) {
      await changeRegistrationStatus(
        { registrationId: id, newStatus: status },
        actor,
        deps,
      )
      statusChanged = true
    }

    if (notes !== undefined) {
      await updateRegistrationNotes(
        { registrationId: id, notes },
        actor,
        deps,
        // Den Statuswechsel hat das Mitglied schon mitgeteilt bekommen.
        { silent: statusChanged },
      )
    }

    return { id }
  })
})
