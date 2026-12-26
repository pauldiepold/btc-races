import type { Access } from '../member/permissions'
import { ROOM_SLUGS } from '../../types/threads'
import { draftStorageKey, readStoredDraft, type DraftState } from '../form-draft'
import { isSameThreadText, preselectedRoom, type ThreadFormValues, type ThreadText } from './thread-form'

/** Entwurf auf dem Gerät (Glossar). */
export interface ThreadDraft extends ThreadFormValues {
  /** Zeitpunkt der letzten Eingabe (ISO). */
  savedAt: string
  /** Beim Bearbeiten: der gespeicherte Stand, von dem der Entwurf ausging. */
  base: ThreadText | null
}

/** Ablage je Mitglied, getrennt für „neu“ und je bearbeitetem Beitrag. */
export function draftKey(userId: number, threadId?: string): string {
  return draftStorageKey('thread', userId, threadId ?? 'new')
}

function hasThreadText<T extends Partial<ThreadText>>(value: T | null): value is T & ThreadText {
  return typeof value?.title === 'string' && typeof value.body === 'string'
}

/** `null` ohne Entwurf und bei einem unlesbaren. Einen unbekannten Raum verwirft es, den Text nicht. */
export function readDraft(storage: Storage, key: string): ThreadDraft | null {
  const stored = readStoredDraft<ThreadDraft>(storage, key)
  if (!hasThreadText(stored)) return null
  if (stored.base && !hasThreadText(stored.base)) return null
  return {
    savedAt: stored.savedAt,
    roomSlug: ROOM_SLUGS.find(slug => slug === stored.roomSlug) ?? null,
    title: stored.title,
    body: stored.body,
    base: stored.base ?? null,
  }
}

/**
 * Werte für das Formular. `start` ist der Ausgangszustand ohne Entwurf: der gefilterte Raum bzw.
 * beim Bearbeiten der gespeicherte Stand, dessen Raum feststeht. `null`, wenn der Entwurf nichts
 * anderes enthält.
 */
export function restoreDraft(draft: ThreadDraft, start: ThreadFormValues, user: Access | null | undefined): ThreadFormValues | null {
  if (isSameThreadText(draft, start)) return null
  const keepsRoom = draft.base || !draft.roomSlug
  return {
    roomSlug: keepsRoom ? start.roomSlug : preselectedRoom(draft.roomSlug, user),
    title: draft.title,
    body: draft.body,
  }
}

/** Wurde der Beitrag seit dem Entwurf geändert? */
export function isDraftOutdated(base: ThreadText | null, saved: ThreadText): boolean {
  return !!base && !isSameThreadText(base, saved)
}

/** `base` ist der Text, von dem die Eingabe ausging. */
export type DraftForm = DraftState<ThreadFormValues, ThreadText>

const textOf = ({ title, body }: ThreadText): ThreadText => ({ title, body })

// In den folgenden Funktionen ist `saved` der Ausgangszustand: beim Bearbeiten der gespeicherte
// Stand, beim Schreiben ein leeres Formular. Solange die Eingabe dasselbe sagt, gibt es keinen Entwurf.

/** Ohne eigene Eingabe. */
export function freshForm(saved: ThreadFormValues): DraftForm {
  return { values: { ...saved }, base: textOf(saved), shownAt: null }
}

/** Der gespeicherte Stand ist da oder hat sich geändert: Die Eingabe folgt ihm nur, wenn dabei nichts verloren geht. */
export function followSaved(form: DraftForm, saved: ThreadFormValues, now: Date): DraftForm {
  const { values, base } = form
  if (base && isSameThreadText(base, saved)) return form
  if (!base || isSameThreadText(values, base) || isSameThreadText(values, saved)) return freshForm(saved)
  return { ...form, shownAt: form.shownAt ?? now.toISOString() }
}

/** Setzt einen Entwurf vom Gerät ein, sofern er etwas anderes sagt als der gespeicherte Stand. */
export function resumeDraft(form: DraftForm, draft: ThreadDraft, saved: ThreadFormValues, user: Access | null | undefined): DraftForm {
  const values = restoreDraft(draft, saved, user)
  return values ? { values, base: draft.base ?? form.base, shownAt: draft.savedAt } : form
}

/** Nach jeder Eingabe. `draft` gehört aufs Gerät; bei `null` ist dort keiner mehr nötig. */
export function recordInput(
  form: DraftForm,
  saved: ThreadFormValues,
  { isNew, now }: { isNew: boolean, now: Date },
): { form: DraftForm, draft: ThreadDraft | null } {
  // Ein Raum allein ist noch kein Entwurf.
  if (isSameThreadText(form.values, saved)) return { form: { ...form, base: textOf(saved) }, draft: null }
  return { form, draft: { ...form.values, savedAt: now.toISOString(), base: isNew ? null : form.base } }
}
