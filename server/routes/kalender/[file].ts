import { db } from 'hub:db'
import { renderCalendar } from '~~/server/calendar'
import { calendarTokenFromFile } from '~~/shared/utils/calendar/calendar-link'
import { linkOrigin } from '~~/shared/utils/auth/link-origin'

/**
 * Feed des Kalender-Abos. Kalender-Apps haben keine Session, hier zählt allein der geheime Link.
 * Ohne `.get` im Dateinamen, sonst bekäme eine Vorab-Anfrage mit HEAD 404.
 */
export default defineEventHandler(async (event) => {
  // Zurücksetzen und Austritt sollen sofort wirken.
  setResponseHeader(event, 'cache-control', 'no-store')

  const token = calendarTokenFromFile(getRouterParam(event, 'file') ?? '')
  const calendar = token && await renderCalendar(db, {
    token,
    now: new Date(),
    baseUrl: linkOrigin(getRequestURL(event), useRuntimeConfig(event).public),
  })
  if (!calendar) {
    // Kein `createError`: Das würde für Kalender-Apps die ganze Fehlerseite rendern.
    setResponseStatus(event, 404)
    return 'Diesen Kalender gibt es nicht.'
  }
  setResponseHeader(event, 'content-type', 'text/calendar; charset=utf-8')
  return calendar
})
