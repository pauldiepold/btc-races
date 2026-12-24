import { db } from 'hub:db'
import { requireNumericIdParam } from '~~/server/utils/route-params'
import { actorFromSession, removeReaction, withThreadErrorMapping } from '~~/server/threads'

export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event)
  const commentId = requireNumericIdParam(event, 'Kommentar-ID', 'cid')
  const emoji = getRouterParam(event, 'emoji', { decode: true }) ?? ''

  await withThreadErrorMapping(() => removeReaction({ commentId, emoji }, actorFromSession(session), { db }))

  setResponseStatus(event, 204)
  return null
})
