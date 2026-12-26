import { z } from 'zod'
import { CANCEL_REASON_MAX_LENGTH } from '~~/shared/utils/event/cancel-reason'

/** Absage-Grund im Body, beim Absagen und beim späteren Ändern. */
export const cancelReasonField = z.string().trim()
  .max(CANCEL_REASON_MAX_LENGTH, `Grund darf höchstens ${CANCEL_REASON_MAX_LENGTH} Zeichen lang sein`)
