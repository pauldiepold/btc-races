import type { Access } from '../member/permissions'
import { canDeleteThread, canEditThread } from './thread-rules'

export type ThreadMenuItem = 'edit' | 'delete'

/** Einträge von „⋯“ am Beitrag in Anzeige-Reihenfolge. Leer heißt: kein „⋯“. */
export function threadMenuItems(
  thread: Parameters<typeof canDeleteThread>[1],
  user: { id: number } & Access | null | undefined,
): ThreadMenuItem[] {
  if (!user) return []
  const actor = { userId: user.id, roles: user.roles, isSuperuser: user.isSuperuser }
  const items: ThreadMenuItem[] = []
  if (canEditThread(actor, thread)) items.push('edit')
  if (canDeleteThread(actor, thread)) items.push('delete')
  return items
}

/** Text der Rückfrage vor dem Löschen. `commentCount` ohne gelöschte. */
export function threadDeleteWarning(commentCount: number): string {
  const affected = commentCount === 0
    ? 'Der Beitrag ist'
    : `Der Beitrag und ${commentCount === 1 ? 'sein Kommentar' : `seine ${commentCount} Kommentare`} sind`
  return `${affected} danach für niemanden mehr sichtbar. Das lässt sich nicht zurücknehmen.`
}
