/**
 * Bindet ein Sheet an den Browser-Verlauf: Solange `open` gilt, schließt „Zurück“
 * dieses Sheet statt die Seite zu verlassen. Logik: `plugins/sheet-history.client.ts`.
 */
export function useSheetHistory(open: Ref<boolean>) {
  const { $sheetHistory } = useNuxtApp()
  const id = useId()
  if (import.meta.server) return

  watch(open, (isOpen) => {
    if (isOpen) {
      $sheetHistory.open(id, () => {
        open.value = false
      })
    }
    else {
      $sheetHistory.close(id)
    }
  }, { immediate: true })
  onScopeDispose(() => $sheetHistory.close(id))
}
