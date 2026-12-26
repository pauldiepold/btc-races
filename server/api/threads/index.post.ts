import { db } from 'hub:db'
import { z } from 'zod'
import { ROOM_SLUGS } from '~~/shared/types/threads'
import { THREAD_BODY_MAX_LENGTH, THREAD_TITLE_MAX_LENGTH } from '~~/shared/utils/threads/thread-form'
import { parseBody } from '~~/server/utils/parse-body'
import { actorFromSession, createThread, withThreadErrorMapping } from '~~/server/threads'

const createThreadSchema = z.object({
  roomSlug: z.enum(ROOM_SLUGS),
  title: z.string().trim().min(1, 'Titel ist erforderlich').max(THREAD_TITLE_MAX_LENGTH, 'Titel ist zu lang'),
  body: z.string().trim().min(1, 'Text ist erforderlich').max(THREAD_BODY_MAX_LENGTH, 'Text ist zu lang'),
})

export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event)
  const data = await parseBody(event, createThreadSchema)

  const actor = actorFromSession(session)

  return withThreadErrorMapping(async () => {
    const { id } = await createThread(data, actor, { db })
    setResponseStatus(event, 201)
    return { id }
  })
})
