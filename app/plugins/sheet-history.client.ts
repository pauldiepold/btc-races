import type { RouteLocationNormalized, Router } from 'vue-router'
import {
  initialSheetHistory,
  isSamePagePop,
  nextSheetHistory,
  readSheetDepth,
  SHEET_DEPTH_KEY,
  type SheetHistoryEffect,
  type SheetHistoryEvent,
  type SheetHistoryState,
} from '~~/shared/utils/sheet-history'

/** So lange darf ein `history.go()` ausbleiben, bevor niemand mehr darauf wartet. */
const TRAVERSAL_TIMEOUT = 1000

/**
 * Zentrale Stelle für „Zurück schließt das oberste Sheet“: ein Stapel, ein
 * `popstate`-Listener. Entschieden wird in `nextSheetHistory`, hier werden nur
 * Browser und Router angebunden. Benutzt wird das über `useSheetHistory`.
 *
 * Sheet-Einträge sind Kopien des Seiten-Eintrags samt Router-State (`back`,
 * `position` …) plus Tiefe. Wechsel zwischen Seite und Sheet bekommt Vue Router
 * nicht mit: Sonst liefen dabei Middleware, Ladebalken und `scrollBehavior`.
 */
export default defineNuxtPlugin({
  name: 'sheet-history',
  // Vor dem Router-Plugin (-20): Nur wer sich zuerst anmeldet, bekommt `popstate` vor Vue
  // Router. `capture` hilft nicht, direkt am `window` zählt in Chrome allein die Reihenfolge.
  order: -30,
  setup(nuxtApp) {
    const { history } = window

    let state: SheetHistoryState = initialSheetHistory
    let router: Router | null = null
    let navigation: RouteLocationNormalized | null = null
    let traversalTimer: ReturnType<typeof setTimeout> | undefined
    let traversalWaiters: (() => void)[] = []
    /** `scrollRestoration` steht nur wegen eines Sheets auf `manual`. */
    let holdingScroll = false
    const dismissHandlers = new Map<string, () => void>()

    function dispatch(event: SheetHistoryEvent) {
      const step = nextSheetHistory(state, event)
      state = step.state
      step.effects.forEach(run)
      if (!state.traversing) {
        clearTimeout(traversalTimer)
        traversalWaiters.forEach(resume => resume())
        traversalWaiters = []
        // Der Browser springt erst nach `popstate`. Bis dahin muss `manual` gelten.
        if (holdingScroll) requestAnimationFrame(() => requestAnimationFrame(releaseScroll))
      }
    }

    function run(effect: SheetHistoryEffect) {
      switch (effect.type) {
        case 'push':
          // Der Router mischt beim Navigieren seinen gemerkten State in den Eintrag. Damit
          // die Seite dabei keine fremde Tiefe erbt, steht ihre eigene immer ausdrücklich da.
          if (effect.depth === 1 && history.state?.[SHEET_DEPTH_KEY] !== 0) markEntry(0)
          holdScroll()
          history.pushState({ ...history.state, [SHEET_DEPTH_KEY]: effect.depth }, '')
          break
        case 'back':
          history.go(-effect.steps)
          clearTimeout(traversalTimer)
          traversalTimer = setTimeout(() => dispatch({ type: 'traversal-lost' }), TRAVERSAL_TIMEOUT)
          break
        case 'mark':
          markEntry(effect.depth)
          break
        case 'dismiss':
          effect.ids.forEach(id => dismissHandlers.get(id)?.())
          break
      }
    }

    /**
     * Nuxt übernimmt die Scroll-Position erst mit der ersten Navigation. Bis dahin spränge der
     * Browser beim Schließen auf den Stand von vor dem Öffnen, auch wenn die Seite dahinter
     * inzwischen gescrollt hat (Filtern).
     */
    function holdScroll() {
      if (history.scrollRestoration === 'manual') return
      history.scrollRestoration = 'manual'
      holdingScroll = true
    }

    /** Sonst verlöre das nächste Neuladen den Scroll-Stand. */
    function releaseScroll() {
      if (!holdingScroll || state.depth > 0 || state.traversing) return
      history.scrollRestoration = 'auto'
      holdingScroll = false
    }

    function markEntry(depth: number) {
      history.replaceState({ ...history.state, [SHEET_DEPTH_KEY]: depth }, '')
    }

    function endNavigation(leavesPage: boolean) {
      navigation = null
      dispatch({ type: 'navigation-end', leavesPage })
    }

    window.addEventListener('popstate', (event) => {
      if (!router) return
      const { state: routerState, location } = router.options.history
      const samePage = isSamePagePop(event.state, { position: routerState.position, location })
      if (samePage) event.stopImmediatePropagation()
      dispatch({ type: 'pop', depth: readSheetDepth(event.state), samePage })
    })

    nuxtApp.hook('app:mounted', () => {
      router = useRouter()

      // Ab der ersten Navigation gehört die Scroll-Position Nuxt.
      router.beforeEach(() => {
        holdingScroll = false
      })

      // Erst auf den Eintrag der Seite zurück, dann navigieren: So bleibt keiner übrig.
      router.beforeResolve((to) => {
        navigation = to
        dispatch({ type: 'navigation-start' })
        if (state.traversing) return new Promise<void>(resolve => traversalWaiters.push(resolve))
      })
      router.afterEach((to, from, failure) => {
        if (!failure && to.path !== from.path) endNavigation(true)
        else if (to === navigation) endNavigation(false)
      })
      router.onError((_error, to) => {
        if (to === navigation) endNavigation(false)
      })

      dispatch({ type: 'start', depth: readSheetDepth(history.state) })
    })

    return {
      provide: {
        sheetHistory: {
          open(id: string, dismiss: () => void) {
            dismissHandlers.set(id, dismiss)
            dispatch({ type: 'open', id })
          },
          close(id: string) {
            dismissHandlers.delete(id)
            dispatch({ type: 'close', id })
          },
          /**
           * Zurück zur vorigen Seite, auch bei offenem Sheet. `router.back()` schlösse dann nur
           * das Sheet. Nur aufrufen, wenn es in der App eine vorige Seite gibt.
           */
          leavePage() {
            const leave = () => history.go(-state.depth - 1)
            if (state.traversing) traversalWaiters.push(leave)
            else leave()
          },
        },
      },
    }
  },
})
