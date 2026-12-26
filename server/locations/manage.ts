import { and, eq, gte, inArray, isNotNull } from 'drizzle-orm'
import * as schema from '~~/server/db/schema'
import { chunk, IN_ARRAY_CHUNK_SIZE } from '~~/server/utils/chunk'
import type { FixedLocation, FixedLocationInput, LocationSuggestion } from '~~/shared/types/locations'
import { oneYearBefore } from '~~/shared/utils/calendar-day'
import { berlinDay } from '~~/shared/utils/event/deadlines'
import { isGoogleMapsLink, locationKey } from '~~/shared/utils/location/locations'
import { MANUAL_EVENT_TYPES } from '~~/shared/utils/registration/registration'
import { LocationError } from './errors'
import type { AppDb } from './lookup'

const { events, fixedLocations } = schema

/** Orte aus LADV bleiben überall unberührt. */
const isManual = inArray(events.type, MANUAL_EVENT_TYPES)

/** Ab so vielen Events wird ein Ort vorgeschlagen. */
const SUGGESTED_FROM = 2

/** Wie oft jede Schreibweise vorkommt, nach `locationKey`. Zählt Events der letzten zwölf Monate und alle künftigen. */
async function loadUsage(db: AppDb, now: Date): Promise<Map<string, string[]>> {
  const rows = await db.select({ location: events.location })
    .from(events)
    .where(and(isManual, isNotNull(events.location), gte(events.date, oneYearBefore(berlinDay(now)))))
  return Map.groupBy(rows.map(row => row.location!.trim()).filter(Boolean), locationKey)
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'de')

/** Meistgenutzte zuerst, bei Gleichstand alphabetisch. */
export async function listFixedLocations(db: AppDb, now = new Date()): Promise<FixedLocation[]> {
  const [rows, usage] = await Promise.all([db.select().from(fixedLocations), loadUsage(db, now)])
  const count = (key: string) => usage.get(key)?.length ?? 0
  return rows
    .sort((a, b) => count(b.nameKey) - count(a.nameKey) || byName(a, b))
    .map(({ id, name, address, mapsUrl }) => ({ id, name, address, mapsUrl }))
}

function mostFrequent(spellings: string[]): string {
  const counts = new Map<string, number>()
  for (const spelling of spellings) counts.set(spelling, (counts.get(spelling) ?? 0) + 1)
  return [...counts].reduce((best, entry) => entry[1] > best[1] ? entry : best)[0]
}

/** Mehrfach von Hand eingetragene Orte, die noch keine festen sind. */
export async function listLocationSuggestions(db: AppDb, now = new Date()): Promise<LocationSuggestion[]> {
  const [rows, usage] = await Promise.all([
    db.select({ nameKey: fixedLocations.nameKey }).from(fixedLocations),
    loadUsage(db, now),
  ])
  for (const { nameKey } of rows) usage.delete(nameKey)
  return [...usage.values()]
    .filter(spellings => spellings.length >= SUGGESTED_FROM)
    .map(spellings => ({ name: mostFrequent(spellings), eventCount: spellings.length }))
    .sort((a, b) => b.eventCount - a.eventCount || byName(a, b))
}

function toValues(input: FixedLocationInput) {
  const name = input.name.trim()
  const mapsUrl = input.mapsUrl?.trim() || null
  if (!name) throw new LocationError('location_name_required')
  if (mapsUrl && !isGoogleMapsLink(mapsUrl)) throw new LocationError('invalid_maps_link')
  return { name, nameKey: locationKey(name), address: input.address?.trim() || null, mapsUrl }
}

const findByKey = (db: AppDb, nameKey: string) => db.query.fixedLocations.findFirst({ where: eq(fixedLocations.nameKey, nameKey) })

async function assertNameFree(db: AppDb, nameKey: string, ownId?: number) {
  const taken = await findByKey(db, nameKey)
  if (taken && taken.id !== ownId) throw new LocationError('location_name_taken')
}

/**
 * Setzt bei allen Events mit dem alten Namen den neuen, auch bei vergangenen. Bewusst nicht über
 * `applyEventPatch`: Für Mitglieder ändert sich nichts, also gibt es keine Benachrichtigung.
 * `updatedAt` steigt von selbst, daran bemerken Kalender-Apps den neuen Namen.
 */
async function renameEventsQueries(db: AppDb, oldName: string, newName: string) {
  if (oldName === newName) return []
  const rows = await db.selectDistinct({ location: events.location })
    .from(events)
    .where(and(isManual, isNotNull(events.location)))
  const spellings = rows.map(row => row.location!)
    .filter(location => locationKey(location) === locationKey(oldName) && location !== newName)
  return chunk(spellings, IN_ARRAY_CHUNK_SIZE).map(part =>
    db.update(events).set({ location: newName }).where(and(isManual, inArray(events.location, part))))
}

/** Legt einen festen Ort an. `fromName`: Er übernimmt einen Vorschlag, dessen Events bekommen seinen Namen. */
export async function createFixedLocation(
  db: AppDb,
  { fromName, ...input }: FixedLocationInput & { fromName?: string },
): Promise<{ id: number }> {
  const values = toValues(input)
  await assertNameFree(db, values.nameKey)
  // Den Vorschlag hat inzwischen jemand übernommen: Seine Events gehören jetzt zu dessen Ort.
  if (fromName && await findByKey(db, locationKey(fromName))) throw new LocationError('suggestion_already_used')
  const renames = fromName?.trim() ? await renameEventsQueries(db, fromName, values.name) : []
  const [[created]] = await withNameConflict(db, values.nameKey, undefined, () => db.batch([
    db.insert(fixedLocations).values(values).returning({ id: fixedLocations.id }),
    ...renames,
  ]))
  return created!
}

/** Ändert die genannten Angaben. Ein neuer Name geht gemeinsam mit ihm auf seine Events über, oder gar nicht. */
export async function updateFixedLocation(db: AppDb, id: number, changes: Partial<FixedLocationInput>): Promise<void> {
  const current = await db.query.fixedLocations.findFirst({ where: eq(fixedLocations.id, id) })
  if (!current) throw new LocationError('location_not_found')
  const values = toValues({ ...current, ...changes })
  await assertNameFree(db, values.nameKey, id)
  const renames = await renameEventsQueries(db, current.name, values.name)
  await withNameConflict(db, values.nameKey, id, () => db.batch([
    db.update(fixedLocations).set(values).where(eq(fixedLocations.id, id)),
    ...renames,
  ]))
}

/** Hat jemand den Namen erst nach der Prüfung vergeben, scheitert der ganze Batch am Unique-Index. */
async function withNameConflict<T>(db: AppDb, nameKey: string, ownId: number | undefined, write: () => Promise<T>): Promise<T> {
  try {
    return await write()
  }
  catch (err) {
    await assertNameFree(db, nameKey, ownId)
    throw err
  }
}

/** Entfernt nur den festen Ort, die Events behalten ihren Text. */
export async function deleteFixedLocation(db: AppDb, id: number): Promise<void> {
  const deleted = await db.delete(fixedLocations).where(eq(fixedLocations.id, id)).returning({ id: fixedLocations.id })
  if (!deleted.length) throw new LocationError('location_not_found')
}
