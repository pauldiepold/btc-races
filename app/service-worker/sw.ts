/// <reference lib="webworker" />

import { precacheAndRoute } from '@vite-pwa/workbox-swkit/precaching'
import { NavigationRoute, registerRoute } from '@vite-pwa/workbox-swkit/routing'
import { legacyEventCommentsPath } from '../../shared/utils/threads/thread-reference'
import { OFFLINE_PAGE } from './offline-page'

declare const self: ServiceWorkerGlobalScope

// Der Dev-SW von vite-pwa injiziert `index.html` als Precache-Eintrag. In der
// SSR-App gibt es die nicht: `/index.html` rendert die Event-Route `/[id]`
// („Event nicht gefunden“), und per `directoryIndex` würde Workbox damit jede
// Navigation auf `/` beantworten — z. B. den Redirect nach dem Magic-Link-Login.
const precacheEntries = self.__WB_MANIFEST.filter(
  entry => (typeof entry === 'string' ? entry : entry.url) !== 'index.html',
)

precacheAndRoute(precacheEntries)

self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

// Seiten kommen immer frisch vom Server, nur ohne Netz erscheint die Offline-Seite. Die Anfrage darf
// höchstens einmal rausgehen (kein Wiederholen, kein Navigation Preload): Ein Magic-Link gilt nur einmal.
registerRoute(new NavigationRoute(async ({ request }) => {
  try {
    return await fetch(request)
  }
  catch {
    return new Response(OFFLINE_PAGE, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
  }
}))

interface PushPayload {
  title?: string
  body?: string
  url?: string
}

self.addEventListener('push', (event) => {
  let data: PushPayload
  try {
    data = event.data?.json() ?? {}
  }
  catch {
    data = { body: event.data?.text() }
  }

  event.waitUntil(
    self.registration.showNotification(data.title ?? 'BTC Races', {
      body: data.body,
      icon: '/pwa-192x192.png',
      data: { url: data.url ?? '/' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = (event.notification.data?.url as string | undefined) ?? '/'
  const linked = new URL(url, self.location.origin)
  // Sonst träfe ein älterer Push den Tab mit dem offenen Event und holte nur ihn nach vorn.
  const target = new URL(legacyEventCommentsPath(linked) ?? linked.href, self.location.origin)

  event.waitUntil(
    (async () => {
      const allClients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      })

      // Tab mit identischem Pfad fokussieren, sonst neues Fenster öffnen.
      // (client.navigate() vermeiden — wirft "The client is inactive".)
      for (const client of allClients) {
        const clientUrl = new URL(client.url)
        if (clientUrl.pathname === target.pathname && 'focus' in client) {
          await client.focus()
          // Der Beitrag springt damit zum neuesten Kommentar (`#neueste`).
          client.postMessage({ type: 'notification-opened', hash: target.hash })
          return
        }
      }

      return self.clients.openWindow(target.href)
    })(),
  )
})
