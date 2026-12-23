import { db, schema } from 'hub:db'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { connectDevice } from '~~/server/push/subscriptions'
import { parseBody } from '~~/server/utils/parse-body'

const subscribeSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    auth: z.string().min(1),
    p256dh: z.string().min(1),
  }),
})

export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event)
  const body = await parseBody(event, subscribeSchema)
  const userId = session.user.id

  const userExists = await db.select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.id, userId))
    .get()

  if (!userExists) {
    await clearUserSession(event)
    throw createError({ statusCode: 401, statusMessage: 'Stale session — please log in again' })
  }

  const userAgent = getRequestHeader(event, 'user-agent') ?? ''
  const deviceHint = deriveDeviceHint(userAgent)

  // Auch der Abgleich beim Öffnen der App läuft hierüber.
  await connectDevice(db, userId, { endpoint: body.endpoint, keys: body.keys, deviceHint })

  return { ok: true }
})

function deriveDeviceHint(ua: string): 'iOS' | 'Android' | 'Desktop' {
  if (/iphone|ipad|ipod/i.test(ua)) return 'iOS'
  if (/android/i.test(ua)) return 'Android'
  return 'Desktop'
}
