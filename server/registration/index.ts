import { makeDomainErrorMapping } from '~~/server/utils/domain-error'
import { RegistrationError } from './errors'
import { errorToHttpStatus } from './http-error'

export { RegistrationError } from './errors'

export const withRegistrationErrorMapping = makeDomainErrorMapping(
  RegistrationError,
  errorToHttpStatus,
)

export type { Actor } from './actor'
export { selfActor, adminActor, actorFromSession } from './actor'

export { registerMember } from './register'
export type { RegisterMemberInput } from './register'

export { changeRegistrationStatus } from './change-status'
export { updateRegistrationNotes } from './update-notes'
export { changeWishDisciplines } from './change-wish-disciplines'
export { saveCoachView } from './save-coach-view'
export { listCommitments } from './list-commitments'

export type { AppDb, EventRow } from './persistence'
