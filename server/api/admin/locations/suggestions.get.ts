import { db } from 'hub:db'
import { listLocationSuggestions } from '~~/server/locations'
import { requirePermission } from '~~/server/utils/auth'

export default defineEventHandler(async (event) => {
  await requirePermission(event, 'locations.manage')
  return listLocationSuggestions(db)
})
