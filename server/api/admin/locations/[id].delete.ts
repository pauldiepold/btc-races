import { db } from 'hub:db'
import { deleteFixedLocation, withLocationErrorMapping } from '~~/server/locations'
import { requirePermission } from '~~/server/utils/auth'
import { requireNumericIdParam } from '~~/server/utils/route-params'

export default defineEventHandler(async (event) => {
  await requirePermission(event, 'locations.manage')
  const id = requireNumericIdParam(event, 'Ort-ID')
  await withLocationErrorMapping(() => deleteFixedLocation(db, id))
  return { id }
})
