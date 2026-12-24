import { db } from 'hub:db'
import { CampaiContactsService } from '~~/server/external-apis/campai-contacts/contacts.service'
import { runSyncMembers } from '~~/server/utils/sync-members'
import { requireCronAuth } from '~~/server/utils/cron-auth'

export default defineEventHandler(async (event) => {
  requireCronAuth(event)
  return await runSyncMembers(db, new CampaiContactsService())
})
