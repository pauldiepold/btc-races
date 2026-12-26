import { requirePermission } from '~~/server/utils/auth'
import { runSyncLadvEvents } from '~~/server/utils/sync-ladv-events'

export default defineEventHandler(async (event) => {
  await requirePermission(event, 'system.sync')
  return await runSyncLadvEvents()
})
