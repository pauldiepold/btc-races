import { db } from 'hub:db'
import { listFixedLocations } from '~~/server/locations'

/** Feste Orte für die Auswahl im Event-Formular, die meistgenutzten zuerst. */
export default defineEventHandler(async (event) => {
  await requireUserSession(event)
  return listFixedLocations(db)
})
