import { eventTypeCapabilities } from './event-types/capabilities'
import { can, type Access } from '../member/permissions'
import type { EventType } from '../registration/registration'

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
  user: { id: number } & Access | null | undefined,
): EventMenuItem[] {
  if (!user) return []

  const canRegister = can(user, 'registrations.manage')
  const canEdit = can(user, 'events.edit-any') || event.createdBy === user.id
  const hasLadvStand = eventTypeCapabilities[event.type].hasLadvStandManagement
  const cancelled = !!event.cancelledAt

  const entries: [EventMenuItem, boolean][] = [
    ['register-member', canRegister && !cancelled],
    ['edit', canEdit],
    ['ladv-entry', canRegister && hasLadvStand && !!event.ladvId],
    ['ladv-meldeliste', canRegister && hasLadvStand && !!event.ladvId],
    ['ladv-sync', hasLadvStand && can(user, 'system.sync')],
    ['cancel', canEdit && !cancelled],
    ['cancel-reason', canEdit && cancelled],
    ['uncancel', canEdit && cancelled],
    ['delete', can(user, 'events.delete')],
  ]
  return entries.filter(([, visible]) => visible).map(([item]) => item)
}
