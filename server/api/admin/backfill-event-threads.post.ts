import { db } from 'hub:db'
import { requirePermission } from '~~/server/utils/auth'
import { backfillEventThreads } from '~~/server/threads'

export default defineEventHandler(async (event) => {
  await requirePermission(event, 'system.maintain')
  const result = await backfillEventThreads({ db })
  return { ok: true, ...result }
})
