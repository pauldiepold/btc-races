<script setup lang="ts">
import { activeNavTab } from '~~/shared/utils/nav'

const route = useRoute()
const activeTab = computed(() => activeNavTab(route.path))

const { visible } = useNavBarVisibility()
const nav = useTemplateRef<HTMLElement>('nav')
useNavBarTracking(nav)

const findPill = () => nav.value?.querySelector<HTMLElement>('[data-nav-pill]')
const findActiveIcon = () => nav.value?.querySelector<HTMLElement>('[aria-current] [data-nav-icon]')

// Die gelbe Fläche liegt im aktiven Punkt und sitzt damit ohne Messen immer richtig: im ersten
// Bild vom Server, beim Drehen und beim Nachladen der Schrift. Nur beim Wechsel des Tabs wird
// gemessen. Dann startet sie dort, wo sie eben noch zu sehen war, auch mitten im Gleiten.
watch(activeTab, async () => {
  const from = findPill()?.getBoundingClientRect()
  await nextTick()
  const pill = findPill()
  // Vorher kein Tab, jetzt keiner, oder die Leiste ist am Desktop ausgeblendet
  if (!from?.width || !pill) return
  if (prefersReducedMotion()) return

  const distance = from.left - pill.getBoundingClientRect().left
  pill.animate([
    { transform: `translateX(${distance}px)`, width: `${from.width}px` },
    { transform: 'none', width: '100%' },
  ], { duration: 280, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' })

  findActiveIcon()?.animate([
    { transform: 'scale(0.86)', easing: 'ease-out' },
    { transform: 'scale(1.1)', offset: 0.55, easing: 'ease-out' },
    { transform: 'none' },
  ], { duration: 320 })
})
</script>

<template>
  <!-- Ausgeblendet liegt die Leiste nur außerhalb des Bildes; Tastaturfokus holt sie zurück. -->
  <AppFloating
    :away="!visible"
    class="mobile-nav z-40 lg:hidden"
  >
    <nav
      ref="nav"
      aria-label="Hauptnavigation"
      class="max-w-[calc(100%-16px)]"
    >
      <ul class="floating-surface pointer-events-auto isolate flex h-(--mobile-nav-height) items-center rounded-full px-1.5">
        <!-- Mindestbreite und Rand der Leiste in Pixeln: Sie wüchsen sonst mit vergrößerter Schrift, und der Text hätte weniger Platz. -->
        <li
          v-for="item in NAV_ITEMS"
          :key="item.tab"
          class="relative min-w-[68px]"
        >
          <!-- Unter allen Punkten (`-z-1`), damit sie beim Gleiten keinen verdeckt -->
          <span
            v-if="activeTab === item.tab"
            data-nav-pill
            class="absolute inset-y-0 left-0 -z-1 w-full rounded-full bg-primary"
          />
          <NuxtLink
            :to="item.to"
            :aria-current="activeTab === item.tab ? 'page' : undefined"
            class="flex h-12 flex-col items-center justify-center gap-px rounded-full px-2 transition-colors active:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            :class="activeTab === item.tab ? 'text-on-primary active:bg-black/10' : 'text-default active:bg-accented'"
          >
            <UIcon
              :name="activeTab === item.tab ? item.iconActive : item.icon"
              data-nav-icon
              class="size-5.5 shrink-0"
            />
            <span class="max-w-full truncate text-[0.6875rem]/3.5 font-semibold">{{ item.shortLabel ?? item.label }}</span>
          </NuxtLink>
        </li>
      </ul>
    </nav>
  </AppFloating>
</template>
