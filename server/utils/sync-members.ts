import type { db as hubDb } from 'hub:db'
import { eq, inArray, isNotNull } from 'drizzle-orm'
import * as schema from '~~/server/db/schema'
import type { CampaiContactsService } from '../external-apis/campai-contacts/contacts.service'
import { chunk, IN_ARRAY_CHUNK_SIZE } from './chunk'
import { resolveRole } from './sections'

type AppDb = typeof hubDb

export type ActiveMemberSource = Pick<CampaiContactsService, 'getActiveMembers'>

/**
 * `completed`: Der ganze Bestand ist abgeglichen.
 * `braked`: Die Notbremse hat gegriffen, fehlende aktive Mitglieder bleiben aktiv.
 * `empty`: Campai hat keine Mitglieder geliefert, der Sync hat nichts geändert.
 */
export type SyncMembersStatus = 'completed' | 'braked' | 'empty'

export type SyncMembersResult = {
  status: SyncMembersStatus
  /** Das Ergebnis als Satz. */
  result: string
  stats: {
    created: number
    updated: number
    skipped: number
    /** Nur Mitglieder, die vorher aktiv waren. */
    deactivated: number
    /** Größer als 0: Die Notbremse hat gegriffen, so viele aktive Mitglieder fehlen in Campai. */
    notDeactivated: number
    duration: string
  }
}

export type SyncMembersOptions = {
  /**
   * Übergeht die Notbremse bis zu dieser Zahl. Fehlen inzwischen mehr Mitglieder als bestätigt,
   * greift sie wieder. Nur für Superuser, der Aufrufer prüft das.
   */
  confirmedDeactivations?: number
}

/** Notbremse: Fehlen mehr aktive Mitglieder als dieser Anteil, gilt die Liste aus Campai als unvollständig. */
const MAX_DEACTIVATION_PERCENT = 10

function exceedsDeactivationLimit(missing: number, active: number): boolean {
  return missing * 100 > active * MAX_DEACTIVATION_PERCENT
}

export async function runSyncMembers(
  db: AppDb,
  source: ActiveMemberSource,
  { confirmedDeactivations = 0 }: SyncMembersOptions = {},
): Promise<SyncMembersResult> {
  console.log('🔄 Starting member sync from Campai...')

  const startTime = Date.now()

  const activeMembers = await source.getActiveMembers()
  console.log(`📥 Fetched ${activeMembers.length} active members from Campai`)

  // Vor dem Anlegen und Aktualisieren lesen: Neue und Zurückgekehrte sollen die Notbremse nicht lockern.
  const knownMembers = await db.query.users.findMany({
    where: isNotNull(schema.users.campaiId),
    columns: { id: true, campaiId: true, membershipStatus: true },
  })

  const syncTimestamp = new Date()
  const activeCampaiIds = new Set<string>()
  let created = 0
  let updated = 0
  let skipped = 0

  for (const contact of activeMembers) {
    const campaiId = contact._id
    // Auch ohne E-Mail: Übersprungen heißt nicht ausgetreten.
    activeCampaiIds.add(campaiId)

    const email = (contact.communication?.email || contact.personal.email)?.toLowerCase()

    if (!email) {
      console.warn(`⚠️  Skipping contact ${campaiId}: no email found`)
      skipped++
      // Rechte dürfen nicht stehen bleiben: Bekannte Mitglieder behalten nur ihre bisherige E-Mail.
      const known = await db.query.users.findFirst({
        where: eq(schema.users.campaiId, campaiId),
        columns: { id: true, email: true },
      })
      if (known) {
        const sections = contact.membership.sections || []
        await db.update(schema.users)
          .set({ sections, role: resolveRole(known.email, sections), lastSyncedAt: syncTimestamp })
          .where(eq(schema.users.id, known.id))
      }
      continue
    }

    const sections = contact.membership.sections || []
    const role = resolveRole(email, sections)
    const avatarUrl = contact.personal?.avatar?.path !== null ? `https://api.campai.com/storage/download/${contact.personal?.avatar?.path}` : ''

    const userData = {
      email,
      firstName: contact.personal.personFirstName || '',
      lastName: contact.personal.personLastName || '',
      role,
      campaiId,
      membershipNumber: contact.membership.number || null,
      membershipStatus: 'active' as const,
      membershipEnterDate: contact.membership.enterDate ? new Date(contact.membership.enterDate) : null,
      membershipLeaveDate: contact.membership.leaveDate ? new Date(contact.membership.leaveDate) : null,
      sections,
      avatarUrl,
      hasLadvStartpass: contact.custom?.['1EAOnH99nXTTRrmreBYuF'] === true ? 1 : 0,
      gender: (contact.personal.type === 'malePerson' ? 'm' : contact.personal.type === 'femalePerson' ? 'w' : null) as 'm' | 'w' | null,
      age: contact.personal.personAge ?? null,
      birthday: contact.personal.personBirthday ? new Date(contact.personal.personBirthday) : null,
      lastSyncedAt: syncTimestamp,
    }

    const existing = await db.query.users.findFirst({
      where: eq(schema.users.campaiId, campaiId),
      columns: { id: true, avatarUrl: true },
    })

    if (existing) {
      const avatarUrlChanged = existing.avatarUrl !== avatarUrl
      await db.update(schema.users)
        .set({
          ...userData,
          ...(avatarUrlChanged ? { avatarNeedsResync: 1 } : {}),
        })
        .where(eq(schema.users.campaiId, campaiId))
      updated++
    }
    else {
      await db.insert(schema.users)
        .values(userData)
      created++
    }
  }

  let deactivated = 0
  let notDeactivated = 0
  if (activeCampaiIds.size > 0) {
    // Fehlende in JS bestimmen: Ein NOT IN über alle IDs sprengt das D1-Parameterlimit,
    // in Blöcke geteilt träfe es jedes Mitglied.
    const missing = knownMembers.filter(member => !activeCampaiIds.has(member.campaiId!))
    const missingActive = missing.filter(member => member.membershipStatus === 'active')
    const missingInactive = missing.filter(member => member.membershipStatus !== 'active')
    const activeBefore = knownMembers.filter(member => member.membershipStatus === 'active').length

    if (exceedsDeactivationLimit(missingActive.length, activeBefore) && missingActive.length > confirmedDeactivations) {
      notDeactivated = missingActive.length
      console.warn(`🛑 Emergency brake: ${notDeactivated} of ${activeBefore} active members missing in Campai, nobody deactivated`)
    }
    else {
      deactivated = missingActive.length
      console.log(`🔴 Deactivated ${deactivated} members`)
    }

    // Auch schon Inaktive: `lastSyncedAt` hält fest, dass der Sync sie geprüft hat (`memberSyncState`).
    // Nach der Notbremse behalten fehlende Aktive ihren alten Stand, daran sind sie später erkennbar.
    const toDeactivate = notDeactivated > 0 ? missingInactive : missing
    for (const members of chunk(toDeactivate, IN_ARRAY_CHUNK_SIZE)) {
      await db
        .update(schema.users)
        .set({
          membershipStatus: 'inactive',
          lastSyncedAt: syncTimestamp,
        })
        .where(inArray(schema.users.id, members.map(member => member.id)))
    }
  }

  let status: SyncMembersStatus = 'completed'
  let result = 'Member sync completed successfully'
  if (activeMembers.length === 0) {
    status = 'empty'
    result = 'Campai hat keine Mitglieder geliefert, niemand wurde geändert'
    console.warn('🛑 Campai returned no members, nothing changed')
  }
  else if (notDeactivated > 0) {
    status = 'braked'
    result = `Notbremse: ${notDeactivated} Mitglieder fehlen in Campai und wurden nicht deaktiviert`
  }

  const duration = ((Date.now() - startTime) / 1000).toFixed(2)
  console.log(`${status === 'completed' ? '✅' : '⚠️ '} Sync ${status} in ${duration}s`)
  console.log(`   Created: ${created} | Updated: ${updated} | Skipped: ${skipped}`)

  return {
    status,
    result,
    stats: { created, updated, skipped, deactivated, notDeactivated, duration: `${duration}s` },
  }
}
