export type NotificationType
  = | 'admin_registered_member'
    | 'admin_changed_member_registration'
    | 'ladv_registered'
    | 'ladv_canceled'
    | 'registration_confirmation'
    | 'athlete_changed_after_ladv'
    | 'athlete_canceled_after_ladv'
    | 'event_canceled'
    | 'event_uncanceled'
    | 'event_changed'
    | 'new_event'
    | 'reminder_deadline_athlete'
    | 'reminder_deadline_admin'
    | 'reminder_event'
    | 'admin_late_registration'
    | 'thread_new_comment'
    | 'thread_announcement'

export type NotificationChannel = 'email' | 'push'

/** Fortschritt einer Zustellung (ein Empfänger, ein Kanal) eines Notification-Jobs. */
export type NotificationDeliveryStatus = 'pending' | 'sent' | 'failed' | 'skipped'

/** Fortschritt eines Versands (`notificationJobs.status`), siehe `processQueue`. */
export type NotificationJobStatus = 'pending' | 'processing' | 'done' | 'failed'

/** Filter „Stand“ im Versand, nicht der gespeicherte `NotificationJobStatus`. „Wartet“: noch nicht alles raus. „Fehlgeschlagen“: der Versand selbst oder mindestens eine Zustellung, endgültig. Beides zugleich ist möglich. */
export type NotificationJobStateFilter = 'waiting' | 'failed'

/** Ein Versand in der Liste der Verwaltung. */
export interface NotificationJobListItem {
  id: number
  type: NotificationType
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

export interface NotificationChannelDefaults {
  default: boolean
  mandatory: boolean
}

export interface NotificationPreferenceChannelState {
  enabled: boolean
  /** Pflicht-Kanal: immer an, lässt sich nicht abschalten. */
  mandatory: boolean
}

export interface NotificationPreferenceEntry {
  type: NotificationType
  email: NotificationPreferenceChannelState
  push: NotificationPreferenceChannelState
}

export interface NotificationPreferencesResponse {
  preferences: NotificationPreferenceEntry[]
}
