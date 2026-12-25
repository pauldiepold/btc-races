import { pageMotion, type PageChange } from '~~/shared/utils/page-motion'

/** Wie die Bewegung in `main.css`: nur mobil. */
const MOBILE = '(width < 64rem)'

/** Solange die neue Seite lädt, steht das Bild still. Dauert das länger, wechselt sie ohne Bewegung. */
const MAX_WAIT_MS = 300

/**
 * Legt je Seitenwechsel fest, ob und wie die Seite gleitet (`pageMotion`). Das Gleiten selbst
 * macht der Browser (View Transitions, angebunden von Nuxt), das Aussehen steht in `main.css`.
 * Nuxt lässt es bei „Bewegung reduzieren“ weg und nach einer Wischgeste, die der Browser schon
 * animiert hat.
 */
export default defineNuxtPlugin((nuxtApp) => {
  const router = useRouter()

  // Ältere Browser kennen View Transitions ohne Typen und scheitern am Aufruf mit Typen.
  const supported = 'startViewTransition' in document && CSS.supports('selector(:active-view-transition-type(page-in))')

  let history: PageChange['history']
  router.options.history.listen((_to, _from, { direction }) => {
    history = direction === 'back' || direction === 'forward' ? direction : undefined
  })

  router.beforeEach((to, from) => {
    const motion = pageMotion({
      from: from.fullPath,
      to: to.fullPath,
      history,
      leaving: isLeavingPage(),
      redirected: !!to.redirectedFrom,
    })
    history = undefined
    if (!motion || !supported || !window.matchMedia(MOBILE).matches) {
      to.meta.viewTransition = false
      return
    }
    // Hat nur eine der Seiten die Navigation, gehört diese zu ihr und gleitet mit.
    const navStays = from.meta.mobileNav !== false && to.meta.mobileNav !== false
    to.meta.viewTransition = {
      enabled: true,
      types: [`page-${motion}`, ...(navStays ? ['page-nav-stays'] : [])],
    }
  })

  nuxtApp.hook('page:view-transition:start', (transition) => {
    const timer = setTimeout(() => transition.skipTransition(), MAX_WAIT_MS)
    transition.updateCallbackDone.catch(() => {}).finally(() => clearTimeout(timer))
  })
})
