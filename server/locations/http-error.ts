import type { LocationErrorCode } from './errors'

const STATUS_BY_CODE: Record<LocationErrorCode, number> = {
  location_not_found: 404,
  location_name_required: 422,
  location_name_taken: 409,
  suggestion_already_used: 409,
  invalid_maps_link: 422,
}

export function errorToHttpStatus(code: LocationErrorCode): number {
  return STATUS_BY_CODE[code]
}
