import { resolveBackLink, type BackLinkTarget } from '~~/shared/utils/back-link'

/**
 * Adapter für Zurück-Buttons: liest den In-App-Vorgänger aus dem History-State
 * von Vue Router und liefert Label, Ziel (nur beim Fallback) und Klick-Handler
 * (nur beim History-Zurück).
 */
export function useBackLink(fallback: MaybeRefOrGetter<BackLinkTarget>) {
  const route = useRoute()
  const router = useRouter()

  // Erst nach dem Mount gesetzt: SSR kennt keinen Vorgänger, so bleibt die Hydration konsistent.
  const previous = ref<string | null>(null)
  onMounted(() => {
    previous.value = (window.history.state?.back as string | null | undefined) ?? null
  })

  const link = computed(() => resolveBackLink({
    previous: previous.value,
    current: route.path,
    fallback: toValue(fallback),
  }))

  const label = computed(() => link.value.label)
  const to = computed(() => link.value.kind === 'fallback' ? link.value.to : undefined)

  function goBack() {
    if (link.value.kind === 'history') router.back()
  }

  return { label, to, goBack }
}
