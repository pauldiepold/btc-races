import { makeDomainErrorMapping } from '~~/server/utils/domain-error'
import { ThreadError } from './errors'
import { errorToHttpStatus } from './http-error'

export const withThreadErrorMapping = makeDomainErrorMapping(
  ThreadError,
  errorToHttpStatus,
)

export type { ThreadActor } from './actor'
export { actorFromSession } from './actor'

export { findEventIdsWithoutThread } from './persistence'
export type { AppDb } from './persistence'

export { ensureEventThread } from './ensure-event-thread'
export { backfillEventThreads } from './backfill-event-threads'

export { listThreads } from './list-threads'
export { getThread } from './get-thread'
export { createThread } from './create-thread'
export { editThread } from './edit-thread'
export { deleteThread } from './delete-thread'

export { listCommentsWithAuthors } from './list-comments-with-authors'
export { createComment } from './create-comment'
export { editComment } from './edit-comment'
export { deleteComment } from './delete-comment'
export { pinComment, unpinComment } from './pin-comment'
export { addReaction, removeReaction } from './react-to-comment'

export { setOverride } from './set-override'
