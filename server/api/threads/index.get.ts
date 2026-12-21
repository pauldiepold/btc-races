import { db } from 'hub:db'
import { z } from 'zod'
import type { ThreadListItem } from '~~/shared/types/threads'
import { ROOM_SLUGS } from '~~/shared/types/threads'
import { listThreads } from '~~/server/threads'

const querySchema = z.object({
  room: z.enum(ROOM_SLUGS).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  excludeEmptyEventThreads: z.enum(['true', 'false']).transform(v => v === 'true').optional(),
})

export default defineEventHandler(async (event): Promise<ThreadListItem[]> => {
  await requireUserSession(event)

  const params = querySchema.safeParse(getQuery(event))
  if (!params.success) {
    throw createError({ statusCode: 400, statusMessage: 'Ungültige Query-Parameter' })
  }

  return listThreads({
    roomSlug: params.data.room,
    limit: params.data.limit,
    excludeEmptyEventThreads: params.data.excludeEmptyEventThreads,
  }, { db })
})
