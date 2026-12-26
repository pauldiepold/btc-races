import { db } from 'hub:db'
import { z } from 'zod'
import { requireNumericIdParam } from '~~/server/utils/route-params'
import { parseBody } from '~~/server/utils/parse-body'
import { actorFromSession, createComment, withThreadErrorMapping } from '~~/server/threads'
import { COMMENT_MAX_LENGTH } from '~~/shared/utils/threads/thread-rules'

const createCommentSchema = z.object({
  body: z.string().trim().min(1, 'Kommentar ist erforderlich').max(COMMENT_MAX_LENGTH, 'Kommentar ist zu lang'),
  replyToId: z.number().int().positive().optional(),
})

export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event)
  const id = requireNumericIdParam(event, 'Thread-ID')
  const data = await parseBody(event, createCommentSchema)

  const actor = actorFromSession(session)

  return withThreadErrorMapping(async () => {
    const { id: commentId } = await createComment(
      { threadId: id, body: data.body, replyToId: data.replyToId },
      actor,
      { db },
    )
    setResponseStatus(event, 201)
    return { id: commentId }
  })
})
