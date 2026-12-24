import { requireSuperuser } from '~~/server/utils/auth'
import { runSeed } from '~~/server/utils/seed'
import { requireSeedAllowed } from '~~/server/utils/seed-guard'

export default defineEventHandler(async (event) => {
  await requireSuperuser(event)
  requireSeedAllowed(event)
  return await runSeed()
})
