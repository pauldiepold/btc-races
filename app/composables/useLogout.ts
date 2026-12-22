export function useLogout() {
  const nuxtApp = useNuxtApp()

  return async function logout() {
    await $fetch('/api/auth/logout', { method: 'POST' })
    // Der Browser kann diese Seite für „Zurück“ einfrieren, samt Speicher.
    nuxtApp.runWithContext(dropEventLists)
    // `force`: Sonst unterbleibt das Neuladen, wenn das letzte keine zehn Sekunden her ist.
    reloadNuxtApp({ path: '/', force: true })
  }
}
