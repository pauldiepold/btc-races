import type { CalendarSettings } from '../utils/calendar/calendar-settings'

export interface CalendarSubscription {
  /** Geheimer Teil des Links. Wer ihn kennt, sieht den Kalender. */
  token: string
  settings: CalendarSettings
}
