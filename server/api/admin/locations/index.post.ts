import { db } from 'hub:db'
import { z } from 'zod'
import { createFixedLocation, withLocationErrorMapping } from '~~/server/locations'
import { requireAdmin } from '~~/server/utils/auth'
import { parseBody } from '~~/server/utils/parse-body'

const bodySchema = z.object({
  name: z.string(),
  address: z.string().nullable(),
  mapsUrl: z.string().nullable(),
  /** Name des übernommenen Vorschlags. */
  fromName: z.string().optional(),
})

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const body = await parseBody(event, bodySchema)
  return withLocationErrorMapping(async () => {
    const created = await createFixedLocation(db, body)
    setResponseStatus(event, 201)
    return created
  })
})
