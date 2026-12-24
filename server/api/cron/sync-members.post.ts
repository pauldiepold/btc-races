import { db } from 'hub:db'
import { CampaiContactsService } from '~~/server/external-apis/campai-contacts/contacts.service'
import { runSyncMembers } from '~~/server/utils/sync-members'
import { requireCronAuth } from '~~/server/utils/cron-auth'

export default defineEventHandler(async (event) => {
  requireCronAuth(event)

  const result = await runSyncMembers(db, new CampaiContactsService())

  // Damit der Lauf im Log des Cron-Workers als Fehler auftaucht.
  if (result.stats.notDeactivated > 0) {
    throw createError({ statusCode: 500, message: result.result, data: result.stats })
  }

  return result
})
