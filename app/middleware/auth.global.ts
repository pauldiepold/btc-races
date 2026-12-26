import { canOpenPath } from '~~/shared/utils/admin/admin-pages'
import { isLoginPage, loginPath, safeRedirectPath } from '~~/shared/utils/auth/login-redirect'

export default defineNuxtRouteMiddleware((to) => {
  // Unbekannte Adressen: 404 statt Login, auch für Gäste
  if (to.matched.length === 0) return

  // Der erste Aufruf zeigt schon die Fehlerseite (`error.vue`). Fehlt dabei die Session, etwa weil
  // die Datenbank nicht antwortet, führte die Weiterleitung sonst zum Login.
  if ((import.meta.server || useNuxtApp().isHydrating) && useError().value) return

  const { loggedIn, user } = useUserSession()

  // Eingeloggt mit einem Ziel auf der Startseite, etwa über einen alten Link oder mit Zurück: gleich weiter
  if (to.path === '/' && loggedIn.value) {
    const target = safeRedirectPath(to.query.redirect)
    if (target) return navigateTo(target, { replace: true })
  }

  // Öffentlich zugängliche Seiten
  if (
    to.path === '/'
    || isLoginPage(to.path)
    || to.path === '/anmeldung-bestaetigt'
    || to.path === '/installieren'
  ) {
    return
  }

  // Event-Detailseiten sind öffentlich (Gäste sehen eingeschränkte Ansicht)
  if (to.meta.public) {
    return
  }

  // Wenn nicht eingeloggt, zum Login auf der Startseite weiterleiten (mit redirect zurück zur Zielseite)
  if (!loggedIn.value) {
    return navigateTo(loginPath(to))
  }

  if (!canOpenPath(to.path, user.value)) {
    return navigateTo('/')
  }
})
