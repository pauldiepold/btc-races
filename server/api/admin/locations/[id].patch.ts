import { db } from 'hub:db'
import { fixedLocationSchema, updateFixedLocation, withLocationErrorMapping } from '~~/server/locations'
import { requirePermission } from '~~/server/utils/auth'
import { parseBody } from '~~/server/utils/parse-body'
import { requireNumericIdParam } from '~~/server/utils/route-params'

export default defineEventHandler(async (event) => {
  await requirePermission(event, 'locations.manage')
  const id = requireNumericIdParam(event, 'Ort-ID')
  const body = await parseBody(event, fixedLocationSchema.partial())
  await withLocationErrorMapping(() => updateFixedLocation(db, id, body))
  return { id }
})
