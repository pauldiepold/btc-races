<script setup lang="ts">
import { eventTypeCapabilities } from '~~/shared/utils/event/event-types/capabilities'
import type { EventType } from '~~/shared/utils/registration/registration'

/** Platzhalter für `EventForm` beim Bearbeiten, in Größe der Felder. */
const props = defineProps<{
  /** Steht oft schon fest, bevor das Event geladen ist. */
  type?: EventType
}>()

const hasRows = computed(() => !!props.type && eventTypeCapabilities[props.type].hasCompetitionMetadata)
const fields = [
  { name: 'name', label: 'w-15', field: 'h-12' },
  { name: 'date', label: 'w-15', field: 'h-12' },
  { name: 'location', label: 'w-10', field: 'h-12' },
  { name: 'description', label: 'w-22', field: 'h-24' },
  { name: 'link', label: 'w-10', field: 'h-12' },
]
</script>

<template>
  <AppFormPage>
    <div
      class="flex flex-col gap-5"
      role="status"
      aria-label="Event wird geladen"
    >
      <template
        v-for="{ name, label, field } in fields"
        :key="name"
      >
        <div
          v-if="name === 'description' && hasRows"
          class="divide-y divide-accented border-y border-accented"
        >
          <div
            v-for="row in 3"
            :key="row"
            class="flex h-13 items-center justify-between"
          >
            <USkeleton class="h-3 w-28" />
            <USkeleton class="h-3 w-16" />
          </div>
        </div>
        <div>
          <div class="mb-2 flex h-5 items-center">
            <USkeleton
              class="h-3"
              :class="label"
            />
          </div>
          <USkeleton
            class="w-full"
            :class="field"
          />
          <div
            v-if="name === 'date'"
            class="mt-2 -mb-2 flex h-11 items-center justify-between"
          >
            <USkeleton class="h-3 w-20" />
            <USkeleton class="h-7 w-12 rounded-full" />
          </div>
        </div>
      </template>
    </div>
    <template #footer>
      <UButton
        label="Änderungen speichern"
        disabled
        class="h-12 justify-center px-4 text-base font-bold disabled:bg-(--ui-border) disabled:text-muted disabled:opacity-100 lg:px-6"
      />
    </template>
  </AppFormPage>
</template>
