import { requireCronAuth } from '~~/server/utils/cron-auth'
import { runSeed } from '~~/server/utils/seed'
import { requireSeedAllowed } from '~~/server/utils/seed-guard'

export default defineEventHandler(async (event) => {
  requireCronAuth(event)
  requireSeedAllowed(event)
  return await runSeed()
})
