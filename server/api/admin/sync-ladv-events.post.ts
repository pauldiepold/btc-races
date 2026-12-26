import { db } from 'hub:db'
import { runSyncLadvEvents } from '~~/server/events'
import { LadvService } from '~~/server/external-apis/ladv/ladv.service'
import { requirePermission } from '~~/server/utils/auth'

export default defineEventHandler(async (event) => {
  await requirePermission(event, 'system.sync')
  return await runSyncLadvEvents(db, new LadvService())
})
