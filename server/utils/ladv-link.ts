import { LadvNotFoundError, LadvService } from '~~/server/external-apis/ladv/ladv.service'
import { LADV_ERRORS } from '~~/shared/utils/ladv/ladv-import'
import { parseLadvLink } from '~~/shared/utils/ladv/ladv'

/** `message` zusätzlich, weil h3 Umlaute aus `statusMessage` entfernt. */
function ladvError(statusCode: number, message: string) {
  return createError({ statusCode, statusMessage: message, message })
}

/**
 * Ausschreibung zu einem Link, für Vorschau und Import. Die Meldung von LADV geht nicht weiter:
 * In der Adresse darin steht der API-Schlüssel.
 */
export async function fetchLadvFromLink(link: string) {
  const ladvId = parseLadvLink(link)
  if (ladvId === null) throw ladvError(400, LADV_ERRORS.invalidLink)

  const service = new LadvService()
  try {
    return { ladvId, ladvData: await service.fetchAusschreibung(ladvId) }
  }
  catch (err) {
    if (err instanceof LadvNotFoundError) throw ladvError(404, LADV_ERRORS.notFound)
    throw ladvError(502, LADV_ERRORS.unreachable)
  }
}
