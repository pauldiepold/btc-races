import { db } from 'hub:db'
import type { Commitment } from '~~/shared/types/events'
import { listCommitments, withRegistrationErrorMapping } from '~~/server/registration'
import { requireEventIdParam } from '~~/server/utils/route-params'

/** Zusagen eines Events für den Verlauf der Kommentare. Login-pflichtig wie der Chat. */
export default defineEventHandler(async (event): Promise<Commitment[]> => {
  await requireUserSession(event)
  const eventId = requireEventIdParam(event)

  return withRegistrationErrorMapping(() => listCommitments({ eventId }, { db }))
})
