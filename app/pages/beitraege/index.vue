<script setup lang="ts">
import * as z from 'zod'
import type { FormSubmitEvent } from '@nuxt/ui'
import { ROOM_SLUGS, type RoomSlug } from '~~/shared/types/threads'
import { ROOMS } from '~~/shared/utils/rooms'
import { filterThreads } from '~~/shared/utils/thread-filter'

definePageMeta({ title: 'Beiträge', layout: 'subpage' })

useHead({ title: 'Beiträge | Berlin Track Club' })

const toast = useToast()
const { session } = useUserSession()
const isAdmin = computed(() => {
  const role = session.value?.user?.role
  return role === 'admin' || role === 'superuser'
})

// ─── Räume ──────────────────────────────────────────────────────────────────
// Gemeinsame Raum-Konfiguration aus shared/utils/rooms.ts. Der Server prüft die
// Anlage-Rechte erneut; die Filterung hier steuert nur Auswahl und Vorauswahl.

const creatableRooms = computed(() =>
  ROOMS
    .filter(r => r.allowedCreatorRoles.includes(isAdmin.value ? 'admin' : 'self'))
    .map(r => ({ value: r.slug, label: r.title })),
)

// ─── Liste ──────────────────────────────────────────────────────────────────
const { loaded, threads, today, status, refresh, update } = useThreadList()
const { filter, change: changeFilter, reset: resetFilter, search } = useThreadFilter(useTemplateRef('list'))
const visibleThreads = computed(() => threads.value ? filterThreads(threads.value, filter.value) : null)

const canCreateHere = computed(() =>
  !filter.value.room || creatableRooms.value.some(r => r.value === filter.value.room),
)

// ─── Anlage ─────────────────────────────────────────────────────────────────
const createOpen = ref(false)
const submitting = ref(false)

const schema = z.object({
  roomSlug: z.enum(ROOM_SLUGS),
  title: z.string().trim().min(1, 'Titel ist erforderlich').max(200, 'Titel ist zu lang'),
  body: z.string().trim().min(1, 'Text ist erforderlich').max(5000, 'Text ist zu lang'),
})
type Schema = z.output<typeof schema>

const state = reactive<{ roomSlug: RoomSlug, title: string, body: string }>({
  roomSlug: creatableRooms.value[0]?.value ?? 'training',
  title: '',
  body: '',
})

function openCreate() {
  const preselect = creatableRooms.value.find(r => r.value === filter.value.room)
  state.roomSlug = preselect?.value ?? creatableRooms.value[0]?.value ?? 'training'
  state.title = ''
  state.body = ''
  createOpen.value = true
}

async function onSubmit(event: FormSubmitEvent<Schema>) {
  submitting.value = true
  try {
    await $fetch('/api/threads', { method: 'POST', body: event.data })
    toast.add({ title: 'Beitrag angelegt', color: 'success' })
    createOpen.value = false
    // Ohne Suche, sonst fehlt der neue Beitrag womöglich in der Liste.
    changeFilter({ room: event.data.roomSlug, search: '' })
    await update()
  }
  catch (e: unknown) {
    const msg = fetchErrorMessage(e)
    toast.add({ title: 'Fehler', description: msg, color: 'error' })
  }
  finally {
    submitting.value = false
  }
}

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
          aria-haspopup="dialog"
          primary
          @click="openCreate"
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
        :can-create="canCreateHere"
        @retry="refresh()"
        @create="openCreate"
        @reset-filter="resetFilter"
      />
    </div>

    <UModal
      v-model:open="createOpen"
      :ui="{ content: 'sm:max-w-lg' }"
    >
      <template #header>
        <p class="text-base font-semibold text-highlighted">
          Neuer Beitrag
        </p>
      </template>

      <template #body>
        <UForm
          id="create-thread-form"
          :schema="schema"
          :state="state"
          class="space-y-5"
          @submit="onSubmit"
        >
          <UFormField
            name="roomSlug"
            label="Raum"
            required
          >
            <USelect
              v-model="state.roomSlug"
              :items="creatableRooms"
              value-key="value"
              label-key="label"
              class="w-full"
            />
          </UFormField>

          <UFormField
            name="title"
            label="Titel"
            required
          >
            <UInput
              v-model="state.title"
              placeholder="Worum geht es?"
              class="w-full"
            />
          </UFormField>

          <UFormField
            name="body"
            label="Text"
            description="Markdown wird unterstützt."
            required
          >
            <UTextarea
              v-model="state.body"
              :rows="6"
              placeholder="Schreib deinen Beitrag …"
              class="w-full"
            />
          </UFormField>
        </UForm>
      </template>

      <template #footer>
        <div class="flex gap-2 ml-auto">
          <UButton
            label="Abbrechen"
            color="neutral"
            variant="ghost"
            @click="createOpen = false"
          />
          <UButton
            type="submit"
            form="create-thread-form"
            label="Veröffentlichen"
            color="primary"
            :loading="submitting"
            :disabled="submitting"
          />
        </div>
      </template>
    </UModal>
  </div>
</template>
