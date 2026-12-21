<script setup lang="ts">
import { activeNavTab } from '~~/shared/utils/nav'
import { initialNavBarState, nextNavBarVisibility, type NavBarEvent } from '~~/shared/utils/nav-bar-visibility'

const route = useRoute()
const state = ref({ ...initialNavBarState })
const activeTab = computed(() => activeNavTab(route.path))

function dispatch(event: NavBarEvent) {
  state.value = nextNavBarVisibility(state.value, event)
}

function isTextInput(el: EventTarget | null) {
  if (!(el instanceof HTMLElement)) return false
  return el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)
}

const onScroll = () => dispatch({ type: 'scroll', y: window.scrollY })
const onFocusIn = (e: FocusEvent) => {
  if (isTextInput(e.target)) dispatch({ type: 'focus-in' })
}
const onFocusOut = (e: FocusEvent) => {
  if (isTextInput(e.target)) dispatch({ type: 'focus-out' })
}

onMounted(() => {
  state.value = { ...state.value, lastY: window.scrollY }
  window.addEventListener('scroll', onScroll, { passive: true })
  document.addEventListener('focusin', onFocusIn)
  document.addEventListener('focusout', onFocusOut)
})
onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll)
  document.removeEventListener('focusin', onFocusIn)
  document.removeEventListener('focusout', onFocusOut)
})

watch(() => route.path, () => dispatch({ type: 'route-change' }))
</script>

<template>
  <nav
    aria-label="Hauptnavigation"
    class="lg:hidden fixed inset-x-0 z-40 flex justify-center px-4 pointer-events-none transition-transform duration-300 ease-out"
    :class="state.visible ? 'translate-y-0' : 'translate-y-[calc(100%+2*var(--mobile-nav-gap))]'"
    :style="{ bottom: 'calc(env(safe-area-inset-bottom) + var(--mobile-nav-gap))' }"
  >
    <ul class="pointer-events-auto flex items-center gap-1 rounded-full border border-default bg-default/90 backdrop-blur p-1.5 shadow-lg">
      <li
        v-for="item in NAV_ITEMS"
        :key="item.tab"
      >
        <NuxtLink
          :to="item.to"
          :aria-label="item.label"
          :aria-current="activeTab === item.tab ? 'page' : undefined"
          class="flex size-12 items-center justify-center rounded-full transition-colors"
          :class="activeTab === item.tab ? 'bg-primary text-inverted' : 'text-muted hover:text-default'"
        >
          <UIcon
            :name="activeTab === item.tab ? item.iconActive : item.icon"
            class="size-6"
          />
        </NuxtLink>
      </li>
    </ul>
  </nav>
</template>
