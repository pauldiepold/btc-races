import { actionErrorMessage, type ActionLine } from '~~/shared/utils/admin/system-status'

/** Aktion einer Zeile: Ergebnis oder Fehler stehen danach unter ihr (`AdminActionRow`), nicht im Toast. */
export function useRowAction(run: () => Promise<ActionLine[]>) {
  const loading = ref(false)
  const lines = ref<ActionLine[]>([])
  /** Auch wenn nur ein Teil scheiterte. Der Button heißt dann „Nochmal“. */
  const failed = computed(() => lines.value.some(line => line.kind === 'error'))

  async function start() {
    if (loading.value) return
    loading.value = true
    lines.value = []
    try {
      lines.value = await run()
    }
    catch (err) {
      lines.value = [{ kind: 'error', text: actionErrorMessage(err) }]
    }
    loading.value = false
  }

  return { loading, lines, failed, start }
}
