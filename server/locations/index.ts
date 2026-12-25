import { makeDomainErrorMapping } from '~~/server/utils/domain-error'
import { LocationError } from './errors'
import { errorToHttpStatus } from './http-error'

export { LocationError } from './errors'
export type { LocationErrorCode } from './errors'

export const withLocationErrorMapping = makeDomainErrorMapping(LocationError, errorToHttpStatus)

export { createFixedLocation, deleteFixedLocation, listFixedLocations, listLocationSuggestions, updateFixedLocation } from './manage'
export type { FixedLocationInput } from './manage'

export { loadFixedLocationLookup } from './lookup'
export type { FixedLocationLookup, FixedLocationRow } from './lookup'
