export type EventErrorCode
  = | 'event_not_found'
    | 'forbidden'
    | 'priority_not_allowed'
    | 'date_required'
    | 'date_in_past'
    | 'invalid_times'
    | 'invalid_last_day'
    | 'last_day_with_times'
    | 'ladv_id_already_imported'
    | 'ladv_cancelled'
    | 'ladv_not_found'
    | 'ladv_unreachable'
    | 'event_not_cancelled'

export type EventErrorData = {
  existingEventId?: number
}

export class EventError extends Error {
  readonly code: EventErrorCode
  readonly data?: EventErrorData

  constructor(code: EventErrorCode, message?: string, data?: EventErrorData) {
    super(message ?? code)
    this.name = 'EventError'
    this.code = code
    this.data = data
  }
}
