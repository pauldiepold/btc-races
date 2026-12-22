import type { ThreadOverrideResponse } from '~~/server/api/threads/[id]/overrides.get'

export type ThreadOverrideState = 'muted' | 'following' | null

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

  async function setState(next: ThreadOverrideState) {
    const id = toValue(threadId)
    if (id == null || saving.value) return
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
            ? 'Du folgst diesem Thread'
            : 'Auto-Empfang aktiv',
        color: 'success',
      })
    }
    catch (e: unknown) {
      const msg = fetchErrorMessage(e)
      toast.add({ title: 'Fehler', description: msg, color: 'error' })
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

  const icon = computed(() => {
    if (state.value === 'muted') return 'i-ph-bell-slash'
    if (state.value === 'following') return 'i-ph-bell-ringing'
    return 'i-ph-bell'
  })

  return { loaded, state, saving, setState, label, icon }
}
