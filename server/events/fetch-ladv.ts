import { LadvNotFoundError, type LadvService } from '~~/server/external-apis/ladv/ladv.service'
import type { NormalizedLadvData } from '~~/shared/types/ladv'
import { LADV_ERRORS } from '~~/shared/utils/ladv/ladv-import'
import { EventError } from './errors'

export type LadvSource = Pick<LadvService, 'fetchAusschreibung'>

/**
 * Holt eine Ausschreibung und ordnet Fehler ein. Die Meldung von LADV steht nur in `cause`, fürs Log:
 * In der Adresse darin steht der API-Schlüssel.
 */
export async function fetchLadvAusschreibung(source: LadvSource, ladvId: number): Promise<NormalizedLadvData> {
  try {
    return await source.fetchAusschreibung(ladvId)
  }
  catch (err) {
    const error = err instanceof LadvNotFoundError
      ? new EventError('ladv_not_found', LADV_ERRORS.notFound)
      : new EventError('ladv_unreachable', LADV_ERRORS.unreachable)
    error.cause = err
    throw error
  }
}
