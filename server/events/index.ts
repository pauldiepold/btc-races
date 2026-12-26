import { makeDomainErrorMapping } from '~~/server/utils/domain-error'
import { EventError } from './errors'
import { errorToHttpStatus } from './http-error'

export { EventError } from './errors'
export { errorToHttpStatus } from './http-error'

export const withEventErrorMapping = makeDomainErrorMapping(
  EventError,
  errorToHttpStatus,
)

export type { EventActor } from './actor'
export { adminActor, actorFromSession } from './actor'

export type { AppDb, EventRow, EventInsert } from './persistence'

export { loadEventDetail } from './detail'

export { listEvents } from './list'
export type { EventViewer } from './list'

export { createManualEvent } from './create-manual'
export { importEventFromLadv, previewLadvImport } from './import-from-ladv'

export { applyEventPatch } from './apply-patch'
export type { EventPatch } from './apply-patch'

export { fetchLadvAusschreibung } from './fetch-ladv'
export type { LadvSource } from './fetch-ladv'
export { runSyncLadvEvents, syncEventFromLadv } from './sync-ladv'

export { cancelEvent } from './cancel'
export { changeCancelReason } from './change-cancel-reason'
export { uncancelEvent } from './uncancel'
export { deleteEvent } from './delete'
