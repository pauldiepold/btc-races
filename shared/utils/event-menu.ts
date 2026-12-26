import { eventTypeCapabilities } from './event-types/capabilities'
import type { EventType } from './registration'

export type EventMenuItem
  = | 'register-member'
    | 'edit'
    | 'ladv-entry'
    | 'ladv-meldeliste'
    | 'ladv-sync'
    | 'cancel'
    | 'cancel-reason'
    | 'uncancel'
    | 'delete'

/**
 * Einträge des Verwalten-Menüs („⋯“) in Anzeige-Reihenfolge. Leer heißt: kein „⋯“.
 * Client-Mirror der Rechte, der Server bleibt die Autorität.
 */
export function eventMenuItems(
  event: {
    type: EventType
    ladvId: number | null
    cancelledAt: Date | string | null
    createdBy: number | null
  },
  user: { id: number, role: 'member' | 'admin' | 'superuser' } | null | undefined,
): EventMenuItem[] {
  if (!user) return []

  const isAdmin = user.role === 'admin' || user.role === 'superuser'
  const canEdit = isAdmin || event.createdBy === user.id
  const ladvAdmin = isAdmin && eventTypeCapabilities[event.type].hasLadvStandManagement
  const cancelled = !!event.cancelledAt

  const entries: [EventMenuItem, boolean][] = [
    ['register-member', isAdmin && !cancelled],
    ['edit', canEdit],
    ['ladv-entry', ladvAdmin && !!event.ladvId],
    ['ladv-meldeliste', ladvAdmin && !!event.ladvId],
    ['ladv-sync', ladvAdmin],
    ['cancel', canEdit && !cancelled],
    ['cancel-reason', canEdit && cancelled],
    ['uncancel', canEdit && cancelled],
    ['delete', user.role === 'superuser'],
  ]
  return entries.filter(([, visible]) => visible).map(([item]) => item)
}
