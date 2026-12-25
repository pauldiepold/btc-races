export type LocationErrorCode
  = | 'location_not_found'
    | 'location_name_required'
    | 'location_name_taken'
    | 'suggestion_already_used'
    | 'invalid_maps_link'

export class LocationError extends Error {
  readonly code: LocationErrorCode

  constructor(code: LocationErrorCode) {
    super(code)
    this.name = 'LocationError'
    this.code = code
  }
}
