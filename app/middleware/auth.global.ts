import { canOpenPath } from '~~/shared/utils/admin-pages'
import { loginPath } from '~~/shared/utils/login-redirect'

export default defineNuxtRouteMiddleware((to) => {
  // Unbekannte Adressen: 404 statt Login, auch für Gäste
  if (to.matched.length === 0) return

  // Der erste Aufruf zeigt schon die Fehlerseite (`error.vue`). Fehlt dabei die Session, etwa weil
  // die Datenbank nicht antwortet, führte die Weiterleitung sonst zum Login.
  if ((import.meta.server || useNuxtApp().isHydrating) && useError().value) return

  const { loggedIn, user } = useUserSession()

  // Öffentlich zugängliche Seiten
  if (
    to.path === '/'
    || to.path === '/login'
    || to.path === '/link-gesendet'
    || to.path === '/anmeldung-bestaetigt'
    || to.path === '/installieren'
  ) {
    return
  }

  // Event-Detailseiten sind öffentlich (Gäste sehen eingeschränkte Ansicht)
  if (to.meta.public) {
    return
  }

  // Wenn nicht eingeloggt, zur Login-Seite weiterleiten (mit redirect zurück zur Zielseite)
  if (!loggedIn.value) {
    return navigateTo(loginPath(to))
  }

  if (!canOpenPath(to.path, user.value?.role)) {
    return navigateTo('/')
  }
})
