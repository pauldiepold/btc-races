import { resolveBackLink, type BackLinkTarget } from '~~/shared/utils/back-link'

/**
 * Adapter für Zurück-Buttons: liest den In-App-Vorgänger aus dem History-State
 * von Vue Router und liefert Label, Ziel (nur beim Fallback) und Klick-Handler
 * (beim Fallback nur für die Bewegung, dorthin führt der Link).
 */
export function useBackLink(fallback: MaybeRefOrGetter<BackLinkTarget>) {
  const route = useRoute()
  const router = useRouter()
  const { loggedIn } = useUserSession()

  const readPrevious = () => (window.history.state?.back as string | null | undefined) ?? null

  // Bei Hydration erst nach dem Mount lesen (SSR kennt keinen Vorgänger, sonst Mismatch).
  // Bei Client-Navigation gibt es keine Hydration: synchron im setup lesen, kein Label-Flackern.
  const previous = ref<string | null>(import.meta.client && !useNuxtApp().isHydrating ? readPrevious() : null)
  onMounted(() => {
    previous.value = readPrevious()
  })

  const link = computed(() => resolveBackLink({
    previous: previous.value,
    current: route.path,
    fallback: toValue(fallback),
    loggedIn: loggedIn.value,
  }))

  const label = computed(() => link.value.label)
  const to = computed(() => link.value.kind === 'fallback' ? link.value.to : undefined)

  function goBack() {
    if (link.value.kind === 'history') router.back()
    else markLeavingPage()
  }

  return { label, to, goBack }
}
