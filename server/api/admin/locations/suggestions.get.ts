import { db } from 'hub:db'
import { listLocationSuggestions } from '~~/server/locations'
import { requireAdmin } from '~~/server/utils/auth'

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  return listLocationSuggestions(db)
})
