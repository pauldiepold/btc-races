/**
 * `completed`: Der ganze Bestand ist synchronisiert.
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

export type SyncLadvEventsResult = {
  result: string
  stats: {
    synced: number
    updated: number
    cancelled: number
    errors: number
    duration: string
  }
}

/** Profilbild, das noch zu laden ist. */
export type PendingAvatar = {
  id: number
  firstName: string | null
  lastName: string | null
  /** Es gibt schon eins, in Campai aber ein neueres. */
  outdated: boolean
}

/** Alle mit Push verbundenen Geräte, ohne Blick auf die Einstellungen. */
export type PushReach = { members: number, devices: number }

/** Ergebnis eines Push an alle Geräte. */
export type PushBroadcastStats = {
  subscriptions: number
  users: number
  sent: number
  expired: number
  failed: number
}

/** Stand der Seite „System“ (`/api/admin/system-status`). */
export type SystemStatus = {
  lastMemberSync: string | null
  /** Größer als 0: Im letzten Campai-Sync hat die Notbremse gegriffen, so viele aktive Mitglieder fehlten. */
  missingMembers: number
  lastLadvSync: string | null
  avatars: { loaded: number, pending: PendingAvatar[] }
  /** Nur für Superuser. */
  superuser: {
    eventsWithoutThread: number
    push: PushReach
  } | null
}
