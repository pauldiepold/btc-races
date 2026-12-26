import { fetchLadvAusschreibung, withEventErrorMapping } from '~~/server/events'
import { LadvService } from '~~/server/external-apis/ladv/ladv.service'
import { LADV_ERRORS } from '~~/shared/utils/ladv/ladv-import'
import { parseLadvLink } from '~~/shared/utils/ladv/ladv'

/** Ausschreibung zu einem Link, für Vorschau und Import. */
export async function fetchLadvFromLink(link: string) {
  const ladvId = parseLadvLink(link)
  if (ladvId === null) {
    throw createError({ statusCode: 400, statusMessage: LADV_ERRORS.invalidLink })
  }

  const source = new LadvService()
  return { ladvId, ladvData: await withEventErrorMapping(() => fetchLadvAusschreibung(source, ladvId)) }
}
