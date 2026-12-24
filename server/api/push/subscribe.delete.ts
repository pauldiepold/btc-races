import { db } from 'hub:db'
import { z } from 'zod'
import { disconnectDevice } from '~~/server/push/subscriptions'
import { parseBody } from '~~/server/utils/parse-body'

const unsubscribeSchema = z.object({
  endpoint: z.string().url(),
})

export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event)
  const body = await parseBody(event, unsubscribeSchema)

  await disconnectDevice(db, session.user.id, body.endpoint)

  return { ok: true }
})
