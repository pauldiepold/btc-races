import { syncErrorMessage, type ActionLine } from '~~/shared/utils/system-status'

/** Aktion einer Zeile: Ergebnis oder Fehler stehen danach unter ihr (`AdminActionRow`), nicht im Toast. */
export function useRowAction(run: () => Promise<ActionLine[]>) {
  const loading = ref(false)
  const lines = ref<ActionLine[]>([])

  async function start() {
    if (loading.value) return
    loading.value = true
    lines.value = []
    try {
      lines.value = await run()
    }
    catch (err) {
      lines.value = [{ kind: 'error', text: syncErrorMessage(err) }]
    }
    loading.value = false
  }

  return { loading, lines, start }
}
