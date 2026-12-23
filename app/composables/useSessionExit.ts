/** Nur im Browser verändern: Der Zustand gilt für die ganze App. */
const unsentTexts = new Set<symbol>()
let loggingOut = false

/** Text, der nur im Speicher liegt. Solange es ihn gibt, führt eine verlorene Session nicht zum Login. */
export function useUnsentText(isUnsent: () => boolean) {
  const id = Symbol('unsent-text')
  onMounted(() => {
    watch(isUnsent, unsent => unsent ? unsentTexts.add(id) : unsentTexts.delete(id), { immediate: true })
  })
  onUnmounted(() => unsentTexts.delete(id))
}

/** Beim Ausloggen bestimmt `useLogout`, wohin es geht. */
export function setLoggingOut(value: boolean) {
  loggingOut = value
}

export function canLeaveForLogin(): boolean {
  return !loggingOut && !unsentTexts.size
}
