import type { LadvTodo } from '~~/shared/types/events'

/**
 * Offene LADV-Todos aller Events, im Speicher gehalten wie die Eventlisten. Sie laden auch neu,
 * wenn die App wieder nach vorn kommt, und nach `refreshEventLists`. Nur für Admins und Superuser.
 * `today` ist der Bezug für Fristen. Auf der Seite selbst vor dem Rendern auf `loaded` warten.
 *
 * `extra`: Die Todos sind hier nur Zusatz (Zahl in Profil und Benutzermenü). Scheitert das
 * Neuladen, gibt es keinen Toast; bei `outdated` dann keine Zahl zeigen.
 */
export function useLadvTodos({ extra = false } = {}) {
  const { data: todos, reload, update, ...list } = useCachedList<LadvTodo[]>({
    key: 'ladv-todos',
    url: '/api/admin/ladv-todos',
    staleTitle: extra ? undefined : 'LADV-Todos konnten nicht aktualisiert werden',
    reloadOnForeground: true,
  })

  // Ein Speichern auf der Event-Seite kann erst fertig werden, wenn man schon wieder hier ist.
  let seen = eventChanges.value
  watch(eventChanges, (count) => {
    if (count !== seen) update()
  })

  /** Nach dem Speichern eines Todos, auch für die Eventlisten. `false`, wenn das Neuladen scheitert. */
  function reloadAfterSave() {
    refreshEventLists()
    // Hier lädt schon `reload`, nicht noch einmal über den Watcher.
    seen = eventChanges.value
    return reload()
  }

  return { ...list, todos, today: useToday(), reloadAfterSave }
}
