import type { ThreadOverrideResponse } from '~~/shared/types/threads'

export type ThreadOverrideState = ThreadOverrideResponse['state']

export const THREAD_OVERRIDE_OPTIONS: { state: ThreadOverrideState, title: string, description: string, icon: string }[] = [
  { state: null, title: 'Automatisch', description: 'Neue Kommentare melden, wenn du beteiligt bist', icon: 'i-ph-bell' },
  { state: 'following', title: 'Folgen', description: 'Jeden neuen Kommentar melden', icon: 'i-ph-bell-ringing' },
  { state: 'muted', title: 'Stummschalten', description: 'Neue Kommentare nicht melden', icon: 'i-ph-bell-slash' },
]

/** Folgen und Stummschalten eines Threads. Vor dem Rendern auf `loaded` warten. */
export function useThreadOverride(threadId: MaybeRefOrGetter<number | null>) {
  const toast = useToast()

  // useRequestFetch statt $fetch: reicht beim SSR den Session-Cookie weiter —
  // sonst 401 im Server-Render und leere Daten bis zum ersten Client-Refresh.
  const requestFetch = useRequestFetch()

  const loaded = useAsyncData<ThreadOverrideResponse | null>(
    () => `thread-override-${toValue(threadId) ?? 'none'}`,
    async () => {
      const id = toValue(threadId)
      if (id == null) return null
      return await requestFetch<ThreadOverrideResponse>(`/api/threads/${id}/overrides`)
    },
    { default: () => null, watch: [() => toValue(threadId)] },
  )
  const { data, refresh } = loaded

  const state = computed<ThreadOverrideState>(() => data.value?.state ?? null)
  const saving = ref(false)

  /** Speichert die Wahl. Liefert bei einem Fehler die Meldung; wo sie steht, entscheidet der Aufrufer. */
  async function setState(next: ThreadOverrideState): Promise<string | null> {
    const id = toValue(threadId)
    if (id == null || saving.value) return null
    saving.value = true
    try {
      await $fetch(`/api/threads/${id}/overrides`, {
        method: 'PUT',
        body: { state: next },
      })
      await refresh()
      toast.add({
        title: next === 'muted'
          ? 'Stummgeschaltet'
          : next === 'following'
            ? 'Du bekommst jeden neuen Kommentar'
            : 'Auto-Empfang aktiv',
        color: 'success',
      })
      return null
    }
    catch (e: unknown) {
      return fetchErrorMessage(e)
    }
    finally {
      saving.value = false
    }
  }

  const label = computed(() => {
    if (state.value === 'muted') return 'Stummgeschaltet'
    if (state.value === 'following') return 'Du folgst'
    return 'Benachrichtigungen'
  })

  const icon = computed(() => THREAD_OVERRIDE_OPTIONS.find(option => option.state === state.value)!.icon)

  return { loaded, state, saving, setState, label, icon }
}
