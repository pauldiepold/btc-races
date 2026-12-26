import { REGISTRATION_LOCK_MESSAGES } from '~~/shared/utils/registration/registration'

export type RegistrationErrorCode
  = | 'event_not_found'
    | 'event_canceled'
    | 'event_past'
    | 'not_a_ladv_event'
    | 'member_not_found'
    | 'inactive_member'
    | 'deadline_expired'
    | 'no_ladv_startpass'
    | 'already_registered'
    | 'registration_not_found'
    | 'forbidden'
    | 'no_ladv_disciplines'
    | 'invalid_initial_status'
    | 'invalid_status_transition'

// Codes, deren Meldung das Mitglied in der UI zu sehen bekommt.
const DEFAULT_MESSAGES: Partial<Record<RegistrationErrorCode, string>> = REGISTRATION_LOCK_MESSAGES

export class RegistrationError extends Error {
  readonly code: RegistrationErrorCode

  constructor(code: RegistrationErrorCode, message?: string) {
    super(message ?? DEFAULT_MESSAGES[code] ?? code)
    this.name = 'RegistrationError'
    this.code = code
  }
}
