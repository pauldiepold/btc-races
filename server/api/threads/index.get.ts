import { db } from 'hub:db'
import type { ThreadListItem } from '~~/shared/types/threads'
import { listThreads } from '~~/server/threads'

export default defineEventHandler(async (event): Promise<ThreadListItem[]> => {
  await requireUserSession(event)

  return listThreads({ db })
})
