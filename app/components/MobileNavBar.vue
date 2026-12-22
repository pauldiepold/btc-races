<script setup lang="ts">
import { activeNavTab } from '~~/shared/utils/nav'

const route = useRoute()
const activeTab = computed(() => activeNavTab(route.path))

const { visible } = useNavBarVisibility()
useNavBarTracking(useTemplateRef<HTMLElement>('nav'))
</script>

<template>
  <!-- Ausgeblendet liegt die Leiste nur außerhalb des Bildes; Tastaturfokus holt sie zurück. -->
  <nav
    ref="nav"
    aria-label="Hauptnavigation"
    class="lg:hidden fixed inset-x-0 bottom-[calc(var(--mobile-nav-gap)+env(safe-area-inset-bottom))] z-40 flex justify-center pointer-events-none transition-transform duration-250 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
    :class="visible ? 'translate-y-0' : 'translate-y-[calc(100%+2*var(--mobile-nav-gap)+env(safe-area-inset-bottom))]'"
  >
    <ul class="floating-surface pointer-events-auto flex h-(--mobile-nav-height) items-center gap-1 rounded-full px-1.5">
      <li
        v-for="item in NAV_ITEMS"
        :key="item.tab"
      >
        <NuxtLink
          :to="item.to"
          :aria-label="item.label"
          :aria-current="activeTab === item.tab ? 'page' : undefined"
          class="flex size-12 items-center justify-center rounded-full transition-colors"
          :class="activeTab === item.tab ? 'bg-primary text-on-primary' : 'text-default'"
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
