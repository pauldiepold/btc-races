import { db } from 'hub:db'
import { loadSessionUser } from '~~/server/members/session-access'
import { GUEST_VIEW_HEADER } from '~~/shared/utils/auth/lost-session'

export default defineEventHandler(async (event) => {
  const path = getRequestURL(event).pathname

  // Cron-Routen verwenden Bearer-Token-Auth im Route-Handler selbst
  // Auth-Routen sind per Definition öffentlich (Login-Flow)
  const publicPaths = ['/api/auth/', '/api/cron/', '/api/push/vapid-public-key']

  const isPublicPath = publicPaths.some(publicPath => path.startsWith(publicPath))

  if (isPublicPath) {
    return
  }

  // GET /api/events und GET /api/events/[id] sind session-optional
  const method = getMethod(event)
  const isPublicEventsRoute
    = method === 'GET'
      && (path === '/api/events' || /^\/api\/events\/[^/]+$/.test(path))

  if (!path.startsWith('/api/')) {
    return
  }

  // Die Session überlebt das Ende der Mitgliedschaft und einen Rollenwechsel. Nach `clearUserSession`
  // und `replaceUserSession` sehen auch die Handler dieses Requests den neuen Stand.
  const { id: _sessionId, ...session } = await getUserSession(event)
  const currentUser = session.user ? await loadSessionUser(db, session.user) : null
  if (session.user && !currentUser) {
    await clearUserSession(event)
  }
  else if (currentUser && currentUser !== session.user) {
    // Nicht `setUserSession`: Das hängt die neuen Bereiche an die alten an.
    await replaceUserSession(event, { ...session, user: currentUser })
  }

  // Ohne Session geht es dort als Gast weiter, alle anderen /api/-Routen antworten mit 401
  if (!isPublicEventsRoute) {
    await requireUserSession(event)
  }
  else if (!currentUser) {
    // Daran erkennt eine offene App, dass ihre Session weg ist (`lost-session.client.ts`)
    setResponseHeader(event, GUEST_VIEW_HEADER, '1')
  }
})
