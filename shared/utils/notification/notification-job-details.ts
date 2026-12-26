import type { NotificationChannel, NotificationDeliveryItem, NotificationDeliveryStatus, NotificationJobDetails } from '../../types/notifications'

/** Inhalt des Sheets zu einem Versand. */

export const CHANNEL_LABELS: Readonly<Record<NotificationChannel, string>> = { push: 'Push', email: 'E-Mail' }

/** Warum `processQueue` eine Zustellung übersprungen hat, so steht es in ihrem `error`. */
export const SKIP_REASONS = {
  inactive: 'inactive member',
  noPushDevice: 'no push device left',
  retiredType: 'retired notification type',
} as const

const SKIP_REASON_LABELS: Readonly<Record<string, string>> = {
  [SKIP_REASONS.inactive]: 'weil inaktiv',
  [SKIP_REASONS.noPushDevice]: 'weil kein Gerät mehr erreichbar war',
  [SKIP_REASONS.retiredType]: 'weil es diese Nachricht nicht mehr gibt',
}

const STATUS_LABELS: Readonly<Record<NotificationDeliveryStatus, string>> = {
  pending: 'wartet',
  sent: 'verschickt',
  failed: 'fehlgeschlagen',
  skipped: 'übersprungen',
}

/** „verschickt“, „übersprungen, weil inaktiv“ */
export function deliveryStatusLabel({ status, error }: Pick<NotificationDeliveryItem, 'status' | 'error'>): string {
  const reason = status === 'skipped' && error && SKIP_REASON_LABELS[error]
  return reason ? `${STATUS_LABELS[status]}, ${reason}` : STATUS_LABELS[status]
}

export interface ChannelResult {
  channel: NotificationChannel
  sent: number
  total: number
  /** Bestimmt die Farbe: `failed` ab einem Fehler, `waiting`, solange etwas offen ist, `skipped`, wenn niemand übrig blieb. */
  state: 'sent' | 'failed' | 'waiting' | 'skipped'
  /** „2 warten“, „1 übersprungen“ */
  notes: string[]
}

/** „8 von 12“ je Kanal. Kanäle ohne Zustellung entfallen. */
export function channelResults(deliveries: readonly NotificationDeliveryItem[]): ChannelResult[] {
  return (['push', 'email'] as const).flatMap((channel) => {
    const own = deliveries.filter(delivery => delivery.channel === channel)
    if (!own.length) return []
    const count = (status: NotificationDeliveryStatus) => own.filter(delivery => delivery.status === status).length
    const [sent, failed, waiting, skipped] = [count('sent'), count('failed'), count('pending'), count('skipped')]
    const notes: string[] = []
    if (waiting) notes.push(`${waiting} ${waiting === 1 ? 'wartet' : 'warten'}`)
    if (skipped) notes.push(`${skipped} übersprungen`)
    return [{
      channel,
      sent,
      total: own.length,
      state: failed ? 'failed' : waiting ? 'waiting' : sent ? 'sent' : 'skipped',
      notes,
    }]
  })
}

/** Was sich in Alltagssprache sagen lässt. Alles andere steht nur im Original da. */
function deliveryFailureReason({ channel, error }: NotificationDeliveryItem): string | null {
  if (channel === 'email' && error?.startsWith('Azure Email API error: 429 ')) return 'Zu viele E-Mails auf einmal, der Anbieter hat abgelehnt'
  // Nur Altbestand: Ohne erreichbares Gerät wird eine Zustellung heute übersprungen (`SKIP_REASONS`).
  if (channel === 'push' && error?.endsWith('without active subscriptions')) return 'Gerät hat Push abgeschaltet'
  return null
}

export interface DeliveryFailureGroup {
  /** Verständlicher Text, `null` bei unbekannten Fehlern */
  reason: string | null
  /** Originaltexte. Zu einem Grund können es mehrere sein, etwa mit verschiedenen Wartezeiten. Leer, wenn keiner gespeichert ist. */
  errors: string[]
  deliveries: NotificationDeliveryItem[]
}

/** Endgültig gescheiterte Zustellungen nach Grund. */
export function groupDeliveryFailures(deliveries: readonly NotificationDeliveryItem[]): DeliveryFailureGroup[] {
  const groups = new Map<string | null, DeliveryFailureGroup>()
  for (const delivery of deliveries) {
    if (delivery.status !== 'failed') continue
    const reason = deliveryFailureReason(delivery)
    const key = reason ?? delivery.error
    const group = groups.get(key) ?? { reason, errors: [], deliveries: [] }
    groups.set(key, group)
    group.deliveries.push(delivery)
    if (delivery.error && !group.errors.includes(delivery.error)) group.errors.push(delivery.error)
  }
  return [...groups.values()]
}

export interface NotificationJobRecipient {
  id: number
  name: string
  deliveries: NotificationDeliveryItem[]
}

/** Alle Personen mit ihren Zustellungen, nach Namen. */
export function groupRecipients(deliveries: readonly NotificationDeliveryItem[]): NotificationJobRecipient[] {
  const recipients = new Map<number, NotificationJobRecipient>()
  for (const delivery of deliveries) {
    const recipient = recipients.get(delivery.recipientId)
    if (recipient) recipient.deliveries.push(delivery)
    else recipients.set(delivery.recipientId, { id: delivery.recipientId, name: delivery.recipientName, deliveries: [delivery] })
  }
  return [...recipients.values()].sort((a, b) => a.name.localeCompare(b.name, 'de'))
}

/**
 * „An 4 erneut senden“, `null` ohne endgültigen Fehler. Gezählt werden Personen wie in der Liste.
 * Scheiterte der Versand, bevor feststand, wer ihn bekommt, fehlt die Zahl. Was dann rausgeht, steht in `retryJob`.
 */
export function retryLabel({ status, deliveries }: Pick<NotificationJobDetails, 'status' | 'deliveries'>): string | null {
  const people = new Set(deliveries.filter(delivery => delivery.status === 'failed').map(delivery => delivery.recipientId)).size
  if (people) return `An ${people} erneut senden`
  return status === 'failed' ? 'Erneut senden' : null
}
