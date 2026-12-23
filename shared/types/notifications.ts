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
