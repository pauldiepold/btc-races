const FILE_EXTENSION = '.ics'

/** Link des Kalender-Abos. Mit der Endung erkennen ihn mehr Kalender-Apps. */
export function calendarLink(origin: string, token: string): string {
  return `${origin}/kalender/${token}${FILE_EXTENSION}`
}

/** Der geheime Teil aus dem letzten Stück des Links, `null`, wenn es keins sein kann. */
export function calendarTokenFromFile(file: string): string | null {
  return file.endsWith(FILE_EXTENSION) ? file.slice(0, -FILE_EXTENSION.length) || null : null
}

/** Derselbe Link mit dem Schema, das iPhone und Mac direkt in der Kalender-App öffnen. */
export function webcalLink(link: string): string {
  return link.replace(/^https?:/, 'webcal:')
}

/**
 * Ob das Gerät `webcal://` in der Kalender-App öffnet: iPhone, iPad und Mac. Ein iPad meldet sich als
 * Mac, das macht hier nichts. So kennt schon der Server das Ergebnis, und beim Hydrieren springt nichts.
 */
export function hasAppleCalendar(userAgent: string): boolean {
  return /iphone|ipad|ipod|macintosh/i.test(userAgent)
}
