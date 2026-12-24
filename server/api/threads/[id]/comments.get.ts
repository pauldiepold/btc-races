import { db } from 'hub:db'
import { z } from 'zod'
import type { CommentWithAuthor } from '~~/shared/types/threads'
import { requireNumericIdParam } from '~~/server/utils/route-params'
import { listCommentsWithAuthors } from '~~/server/threads'

const querySchema = z.object({
  since: z.coerce.date().optional(),
})

export default defineEventHandler(async (event): Promise<CommentWithAuthor[]> => {
  await requireUserSession(event)
  const id = requireNumericIdParam(event, 'Thread-ID')

  const params = querySchema.safeParse(getQuery(event))
  if (!params.success) {
    throw createError({ statusCode: 400, statusMessage: 'Ungültige Query-Parameter' })
  }

  return listCommentsWithAuthors({ threadId: id, since: params.data.since }, { db })
})
