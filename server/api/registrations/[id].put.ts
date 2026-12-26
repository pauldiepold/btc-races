import { db } from 'hub:db'
import { z } from 'zod'
import { requirePermission } from '~~/server/utils/auth'
import {
  adminActor,
  saveCoachView,
  withRegistrationErrorMapping,
} from '~~/server/registration'
import { parseBody } from '~~/server/utils/parse-body'
import { requireNumericIdParam } from '~~/server/utils/route-params'

const bodySchema = z.discriminatedUnion('status', [
  z.object({
    status: z.literal('registered'),
    disciplines: z.array(z.object({
      discipline: z.string().min(1),
      ageClass: z.string().min(1),
    })),
  }),
  z.object({ status: z.literal('canceled') }),
])

/** Speichert die Coach-Ansicht, die `GET` auf derselben Adresse liefert. */
export default defineEventHandler(async (event) => {
  const session = await requirePermission(event, 'registrations.manage')
  const registrationId = requireNumericIdParam(event, 'Anmeldungs-ID')
  const save = await parseBody(event, bodySchema)

  return withRegistrationErrorMapping(() =>
    saveCoachView({ registrationId, ...save }, adminActor(session), { db }),
  )
})
