import type { CalendarSelection } from '../utils/calendar-selection'

export interface CalendarSubscription {
  /** Geheimer Teil des Links. Wer ihn kennt, sieht den Kalender. */
  token: string
  selection: CalendarSelection
}
