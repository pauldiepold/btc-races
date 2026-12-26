import type { SyncLadvEventsResult } from '~~/shared/types/system'
import { applyLadvSync, type ApplyLadvSyncDeps, type ApplyLadvSyncResult } from './apply-ladv-sync'
import { fetchLadvAusschreibung, type LadvSource } from './fetch-ladv'
import { loadEventsForLadvSync, type AppDb, type EventRow } from './persistence'

/** Gleicht ein Event aus LADV mit seiner Ausschreibung ab. */
export async function syncEventFromLadv(
  event: Pick<EventRow, 'id' | 'ladvId'>,
  source: LadvSource,
  deps: ApplyLadvSyncDeps,
): Promise<ApplyLadvSyncResult> {
  return applyLadvSync(event.id, await fetchLadvAusschreibung(source, event.ladvId!), deps)
}

/** Gleicht alle Events aus LADV ab, die noch nicht vergangen sind. Ein Fehler betrifft nur sein Event. */
export async function runSyncLadvEvents(db: AppDb, source: LadvSource): Promise<SyncLadvEventsResult> {
  console.log('🔄 Starting LADV events sync...')
  const startTime = Date.now()

  const events = await loadEventsForLadvSync(db)
  console.log(`📥 Found ${events.length} upcoming LADV events to sync`)

  let synced = 0
  let updated = 0
  let cancelled = 0
  let errors = 0

  for (const event of events) {
    try {
      const result = await syncEventFromLadv(event, source, { db })
      if (result.ladvDataChanged) updated++
      if (result.cancelled) cancelled++
      synced++
    }
    catch (err) {
      console.error(`⚠️  LADV sync failed for event ${event.id} (ladvId: ${event.ladvId}):`, err)
      errors++
    }
  }

  const duration = ((Date.now() - startTime) / 1000).toFixed(2)
  console.log(`✅ LADV sync completed in ${duration}s — synced: ${synced}, updated: ${updated}, cancelled: ${cancelled}, errors: ${errors}`)

  return {
    result: 'LADV-Events-Sync abgeschlossen',
    stats: { synced, updated, cancelled, errors, duration: `${duration}s` },
  }
}
