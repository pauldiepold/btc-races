import { postStart } from '~~/shared/utils/threads/thread-reference'

/** Ein Beitrag wurde gerade gespeichert, und seine Seite soll den neuen Text zeigen. Gilt für einen Besuch. */
export const useSavedPost = () => useState('post-saved', () => false)

/** Wo die Beitragsseite beim Öffnen steht (`postStart`). Nur beim Seitenwechsel und im Setup fragen. */
export function readPostStart(hash: string) {
  // `forward` heißt: mit Zurück wieder hier.
  const returning = import.meta.client && !useNuxtApp().isHydrating && !!window.history.state?.forward
  return postStart({ hash, returning, saved: useSavedPost().value })
}
