import { canOpenPath } from '~~/shared/utils/admin-pages'
import { loginPath } from '~~/shared/utils/login-redirect'

export default defineNuxtRouteMiddleware((to) => {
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
