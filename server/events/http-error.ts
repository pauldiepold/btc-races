import type { EventErrorCode } from './errors'

const STATUS_BY_CODE: Record<EventErrorCode, number> = {
  event_not_found: 404,
  forbidden: 403,
  priority_not_allowed: 403,
  date_required: 422,
  date_in_past: 422,
  invalid_times: 422,
  invalid_last_day: 422,
  last_day_with_times: 422,
  ladv_id_already_imported: 409,
  ladv_cancelled: 422,
  ladv_not_found: 404,
  ladv_unreachable: 502,
  event_not_cancelled: 409,
}

export function errorToHttpStatus(code: EventErrorCode): number {
  return STATUS_BY_CODE[code]
}
