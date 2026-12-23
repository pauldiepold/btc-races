import { db } from 'hub:db'
import { hasAppAccess } from '~~/server/members/session-access'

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

  // Die Session überlebt das Ende der Mitgliedschaft. Nach `clearUserSession` sehen
  // auch die Handler dieses Requests keine Session mehr.
  const { user } = await getUserSession(event)
  if (user && !await hasAppAccess(db, user.id)) {
    await clearUserSession(event)
  }

  // Ohne Session geht es dort als Gast weiter, alle anderen /api/-Routen antworten mit 401
  if (!isPublicEventsRoute) {
    await requireUserSession(event)
  }
})
