import type { db as hubDb } from 'hub:db'
import * as schema from '~~/server/db/schema'
import { fixedLocationLookup, type LocatedEvent } from '~~/shared/utils/location/locations'

export type AppDb = typeof hubDb

export type FixedLocationRow = typeof schema.fixedLocations.$inferSelect

/** Der feste Ort eines Events, siehe `fixedLocationLookup`. */
export type FixedLocationLookup = (event: LocatedEvent) => FixedLocationRow | null

/** Lädt die kurze Liste der festen Orte einmal, danach lässt sie sich für beliebig viele Events befragen. */
export async function loadFixedLocationLookup(db: AppDb): Promise<FixedLocationLookup> {
  return fixedLocationLookup(await db.select().from(schema.fixedLocations))
}
