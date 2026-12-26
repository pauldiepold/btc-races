import { actionErrorMessage } from '~~/shared/utils/admin/system-status'

/**
 * Aktion hinter einer Rückfrage (`AppConfirm`). Sie bleibt offen, bis die Aktion fertig ist, und
 * zeigt, was schiefging. Hat man sie vorher geschlossen, kommt der Fehler als Toast.
 *
 * `run` wirft bei einem Fehler oder liefert selbst einen Text, dann bleibt die Rückfrage offen.
 */
export function useConfirmedAction({ run, failedTitle }: {
  run: () => Promise<string | undefined>
  /** Titel des Toasts */
  failedTitle: string
}) {
  const toast = useToast()
  const open = ref(false)
  const loading = ref(false)
  const problem = ref('')

  watch(open, (isOpen) => {
    if (isOpen && !loading.value) problem.value = ''
  })

  let left = false
  onBeforeUnmount(() => {
    left = true
  })

  async function confirm() {
    if (loading.value) return
    loading.value = true
    problem.value = ''
    const message = await run().catch(actionErrorMessage)
    loading.value = false
    if (!message) open.value = false
    else if (open.value && !left) problem.value = message
    else toast.add({ title: failedTitle, description: message, color: 'error' })
  }

  return { open, loading, problem, confirm }
}
