import { clearDrafts } from '~~/shared/utils/thread-draft'

export function useLogout() {
  return async function logout() {
    await $fetch('/api/auth/logout', { method: 'POST' })
    clearDrafts(localStorage)
    // Der Browser kann diese Seite für „Zurück“ einfrieren, samt allem, was die alte Session
    // zeigte. Kommt sie wieder, lädt sie neu und bleibt bis dahin verborgen.
    window.addEventListener('pagehide', () => {
      document.body.style.visibility = 'hidden'
    })
    window.addEventListener('pageshow', (event) => {
      if (event.persisted) window.location.reload()
    })
    // `force`: Sonst unterbleibt das Neuladen, wenn das letzte keine zehn Sekunden her ist.
    reloadNuxtApp({ path: '/', force: true })
  }
}
