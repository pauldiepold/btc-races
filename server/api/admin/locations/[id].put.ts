import { db } from 'hub:db'
import { z } from 'zod'
import { updateFixedLocation, withLocationErrorMapping } from '~~/server/locations'
import { requireAdmin } from '~~/server/utils/auth'
import { parseBody } from '~~/server/utils/parse-body'
import { requireNumericIdParam } from '~~/server/utils/route-params'

const bodySchema = z.object({
  name: z.string(),
  address: z.string().nullable(),
  mapsUrl: z.string().nullable(),
})

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const id = requireNumericIdParam(event, 'Ort-ID')
  const body = await parseBody(event, bodySchema)
  await withLocationErrorMapping(() => updateFixedLocation(db, id, body))
  return { id }
})
