<script setup lang="ts">
import { filterThreads } from '~~/shared/utils/threads/thread-filter'
import { preselectedRoom, writeThreadPath } from '~~/shared/utils/threads/thread-form'

definePageMeta({ title: 'Beiträge', layout: 'subpage' })

useHead({ title: 'Beiträge | Berlin Track Club' })

const { user } = useUserSession()

const { loaded, threads, today, status, refresh } = useThreadList()
const { filter, change: changeFilter, reset: resetFilter, search } = useThreadFilter(useTemplateRef('list'))
const visibleThreads = computed(() => threads.value ? filterThreads(threads.value, filter.value) : null)

// ─── Schreiben ────────────────────────────────────────────────────────────────
const writableRoom = computed(() => preselectedRoom(filter.value.room, user.value))
const writePath = computed(() => writeThreadPath(writableRoom.value))
/** Im gewählten Raum darf man nicht schreiben (Ankündigungen). */
const readOnlyRoom = computed(() => filter.value.room !== null && !writableRoom.value)

await loaded
</script>

<template>
  <div class="[--thread-list-top:var(--app-top-bar-height)] lg:[--thread-list-top:calc(var(--ui-header-height)+3.75rem)]">
    <!-- Über der Liste (`--thread-list-top`) kleben mobil die Kopfleiste, am Desktop Kopfnavigation und Filterzeile. -->
    <AppTopBar
      v-model:search="search"
      title="Beiträge"
      line-on-scroll
      search-label="Beiträge suchen"
      search-placeholder="Beiträge suchen"
    >
      <template #actions="{ openSearch }">
        <AppTopBarButton
          icon="i-ph-magnifying-glass"
          label="Suchen"
          class="lg:hidden"
          @click="openSearch"
        />
        <AppTopBarButton
          icon="i-ph-plus"
          label="Neuer Beitrag"
          :to="writePath"
          primary
        />
      </template>
    </AppTopBar>

    <!-- Leerraum am Seitenende, mobil für die Filterleiste. Den für Navigation und sicheren Rand bringt app.vue mit. -->
    <div class="mx-auto w-full max-w-(--app-column-width) pb-14">
      <ThreadsThreadFilterBar
        :filter="filter"
        @change="changeFilter"
      />
      <ThreadsThreadList
        ref="list"
        :threads="visibleThreads"
        :today="today"
        :failed="status === 'error'"
        :room="filter.room"
        :search="filter.search"
        :write-path="readOnlyRoom ? null : writePath"
        @retry="refresh()"
        @reset-filter="resetFilter"
      />
    </div>
  </div>
</template>
