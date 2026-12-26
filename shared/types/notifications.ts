/** „Neues Event“, je Event-Art eine eigene Art (`newEventTypeOf`). */
export type NewEventNotificationType = 'new_competition' | 'new_training' | 'new_social'

export type NotificationType
  = | 'admin_registered_member'
    | 'admin_changed_member_registration'
    | 'ladv_registered'
    | 'ladv_canceled'
    | 'event_canceled'
    | 'event_uncanceled'
    | 'event_changed'
    | NewEventNotificationType
    | 'weekly_overview'
    | 'reminder_deadline_athlete'
    | 'reminder_event'
    | 'daily_ladv_todos'
    | 'urgent_ladv_todo'
    | 'thread_new_comment'
    | 'thread_announcement'

/**
 * Arten, die es nicht mehr gibt. Sie stehen nur noch in alten Versänden (und Einstellungen): Die
 * Verwaltung kann sie lesen, verschickt wird nichts mehr (`finishRetiredJobs`). Wer eine Art streicht,
 * verschiebt sie hierher und ihre Bezeichnung nach `RETIRED_NOTIFICATION_TYPE_LABELS`.
 */
export type RetiredNotificationType
  = | 'registration_confirmation'
    | 'new_event'
    | 'reminder_deadline_admin'
    | 'admin_late_registration'
    | 'athlete_changed_after_ladv'
    | 'athlete_canceled_after_ladv'

/** Was in der Datenbank stehen kann. */
export type StoredNotificationType = NotificationType | RetiredNotificationType

export type NotificationChannel = 'email' | 'push'

/** Inhalt eines Pushs, wie ihn der Server an den Service Worker schickt. */
export interface PushNotificationPayload {
  title: string
  body: string
  url?: string
  /** Pushes mit derselben Kennung ersetzen sich auf dem Gerät. Ohne Kennung stapeln sie sich. */
  tag?: string
  /** Gehört zu `tag`: Die höhere Zahl ist neuer und wird von einer niedrigeren nicht verdrängt. */
  sequence?: number
}

/** Fortschritt einer Zustellung (ein Empfänger, ein Kanal) eines Notification-Jobs. */
export type NotificationDeliveryStatus = 'pending' | 'sent' | 'failed' | 'skipped'

/** Fortschritt eines Versands (`notificationJobs.status`), siehe `processQueue`. */
export type NotificationJobStatus = 'pending' | 'processing' | 'done' | 'failed'

/** Filter „Stand“ im Versand, nicht der gespeicherte `NotificationJobStatus`. „Wartet“: noch nicht alles raus. „Fehlgeschlagen“: der Versand selbst oder mindestens eine Zustellung, endgültig. Beides zugleich ist möglich. */
export type NotificationJobStateFilter = 'waiting' | 'failed'

/** Ein Versand in der Liste der Verwaltung. */
export interface NotificationJobListItem {
  id: number
  type: StoredNotificationType
  status: NotificationJobStatus
  createdAt: string
  /** Name des Events oder Titel des Beitrags */
  subject: string | null
  /** Personen. Wer Push und E-Mail bekommt, zählt einmal. */
  recipientCount: number
  deliveryCount: number
  /** Endgültig gescheiterte Zustellungen. Was die Queue noch selbst versucht, zählt nicht. */
  failedCount: number
}

export interface NotificationJobListResponse {
  items: NotificationJobListItem[]
  /** Alle passenden, nicht nur die geladenen */
  total: number
}

/** Eine Zustellung im Sheet zum Versand. */
export interface NotificationDeliveryItem {
  channel: NotificationChannel
  recipientId: number
  recipientName: string
  /** `failed` nur, wenn sie endgültig gescheitert ist. Was die Queue noch selbst versucht, ist `pending`, `error` nennt dann den letzten Fehler. */
  status: NotificationDeliveryStatus
  error: string | null
  sentAt: string | null
}

/** Einzelheiten zu einem Versand. */
export interface NotificationJobDetails {
  id: number
  status: NotificationJobStatus
  /** Versuche, die Zustellungen anzulegen */
  attempts: number
  error: string | null
  /** Ohne die Empfänger, die stehen in `deliveries`, sobald die Zustellungen angelegt sind. */
  payload: Record<string, unknown>
  deliveries: NotificationDeliveryItem[]
}

/** Stand aller Versände, für das Profil und den Hinweis über der Liste. */
export interface NotificationSummary {
  /** Versände, bei denen noch nicht alles raus ist */
  waiting: number
  /** Endgültige Fehler der letzten 7 Tage: Zustellungen je Kanal und Versände, bei denen es dazu gar nicht kam. */
  recentFailures: Record<NotificationChannel | 'unsent', number>
}

/** Wie wichtig eine Art ist. Daraus folgen ihre Kanäle, siehe `channelStates`. „Wichtig“, „Persönlich“, „Nebenbei“. */
export type NotificationLevel = 'important' | 'personal' | 'casual'

export interface NotificationPreferenceChannelState {
  /** Stellung des Schalters. Ob Push ankommt, hängt auch am Gerät (`deliveringChannels`). */
  enabled: boolean
  /** Pflicht-Kanal: immer an, lässt sich nicht abschalten. */
  mandatory: boolean
  /** E-Mail ist nur an, weil kein Gerät mit Push verbunden ist, nicht durch eigene Wahl. */
  replacesPush: boolean
  /** Kommt nicht einzeln, sondern gesammelt in der Wochenübersicht. */
  weekly?: true
}

/** Ein Kanal, den es für die Art nicht gibt, fehlt. */
export type NotificationChannelStates = Partial<Record<NotificationChannel, NotificationPreferenceChannelState>>

export interface NotificationPreferenceEntry extends NotificationChannelStates {
  type: NotificationType
}

export interface NotificationPreferencesResponse {
  /** Das Mitglied hat mindestens ein Gerät mit Push, nicht unbedingt dieses. */
  hasPushDevice: boolean
  preferences: NotificationPreferenceEntry[]
}
