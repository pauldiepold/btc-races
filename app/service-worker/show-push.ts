/** Inhalt eines Pushs, wie ihn der Server schickt (`PushNotificationPayload`). */
export interface PushData {
  title?: string
  body?: string
  url?: string
  /** Pushes mit derselben Kennung ersetzen sich, ohne Kennung stapeln sie sich. */
  tag?: string
  /** Reihenfolge innerhalb der Kennung, die höhere Zahl ist neuer. */
  sequence?: number
}

interface ShownPush {
  title: string
  body?: string
  data?: unknown
}

interface PushOptions {
  body?: string
  icon: string
  data: { url: string, sequence?: number }
  tag?: string
  /** Kennt TypeScript noch nicht. Ohne ersetzt der Browser stumm; ohne `tag` wirft er. */
  renotify?: boolean
}

/** Der benutzte Teil der `ServiceWorkerRegistration`. */
export interface PushRegistration {
  getNotifications: (filter: { tag: string }) => Promise<ShownPush[]>
  showNotification: (title: string, options: PushOptions) => Promise<void>
}

/**
 * Zeigt Pushes nacheinander an. Die Queue verschickt neuere Aufträge zuerst und wiederholt
 * gescheiterte, ein älterer Push kann also nach dem neueren ankommen. Er darf ihn nicht verdrängen.
 */
export function createPushDisplay(registration: PushRegistration): (push: PushData) => Promise<void> {
  let previous: Promise<unknown> = Promise.resolve()

  return (push) => {
    const current = previous.then(() => show(registration, push))
    previous = current.catch(() => {})
    return current
  }
}

async function show(registration: PushRegistration, { title = 'BTC Races', body, url = '/', tag, sequence }: PushData): Promise<void> {
  const icon = '/pwa-192x192.png'
  if (!tag) return registration.showNotification(title, { body, icon, data: { url } })

  const newer = (await registration.getNotifications({ tag })).find(shown => sequenceOf(shown) > (sequence ?? 0))
  if (newer) {
    // Noch einmal stumm zeigen statt nichts: Browser verlangen zu jedem Push eine sichtbare Nachricht.
    return registration.showNotification(newer.title, { body: newer.body, icon, tag, data: newer.data as PushOptions['data'] })
  }
  return registration.showNotification(title, { body, icon, tag, renotify: true, data: { url, sequence } })
}

function sequenceOf({ data }: ShownPush): number {
  return (data as Partial<PushOptions['data']> | null | undefined)?.sequence ?? 0
}
