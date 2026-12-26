import { db } from 'hub:db'
import { runSyncLadvEvents } from '~~/server/events'
import { LadvService } from '~~/server/external-apis/ladv/ladv.service'
import { requireCronAuth } from '~~/server/utils/cron-auth'

export default defineEventHandler(async (event) => {
  requireCronAuth(event)
  return await runSyncLadvEvents(db, new LadvService())
})
