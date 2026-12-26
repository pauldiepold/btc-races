import type { LadvPreview } from '~~/shared/types/ladv'
import { parseLadvLink } from '~~/shared/utils/ladv/ladv'
import type { LadvLookup } from '~~/shared/utils/ladv/ladv-import'

/** Beim Tippen ist schon der Anfang einer Nummer gültig. */
const TYPING_DELAY = 300

/**
 * Vorschau zum Link einer Ausschreibung. Sie lädt von selbst und beginnt mit jeder anderen
 * Nummer neu; Antworten zu einer früheren zählen dann nicht mehr. `null`, solange keine da ist.
 */
export function useLadvPreview(link: Ref<string>) {
  const lookup = shallowRef<LadvLookup | null>(null)
  const ladvId = computed(() => parseLadvLink(link.value))

  let current: AbortController | null = null

  async function load(delay = 0) {
    current?.abort()
    lookup.value = null
    if (ladvId.value === null) return

    const { signal } = current = new AbortController()
    if (delay) await new Promise(resolve => setTimeout(resolve, delay))
    if (signal.aborted) return

    const result = await fetchPreview(signal)
    if (!signal.aborted) lookup.value = result
  }

  async function fetchPreview(signal: AbortSignal): Promise<LadvLookup> {
    try {
      const preview = await $fetch<LadvPreview>('/api/events/ladv-preview', {
        query: { url: link.value },
        signal,
        retry: 0,
      })
      return { status: 'loaded', preview }
    }
    catch (err) {
      return { status: (err as { status?: number }).status === 404 ? 'not_found' : 'unreachable' }
    }
  }

  // `sync`: Zum neuen Link ist die alte Vorschau nie zu sehen.
  watch(ladvId, () => load(TYPING_DELAY), { flush: 'sync' })
  onBeforeUnmount(() => current?.abort())

  /** Jemand anderes hat den Wettkampf inzwischen importiert. */
  function markExisting(existingEventId: string) {
    if (lookup.value?.status !== 'loaded') return
    lookup.value = { status: 'loaded', preview: { ...lookup.value.preview, existingEventId } }
  }

  return { ladvId, lookup, retry: () => load(), markExisting }
}
