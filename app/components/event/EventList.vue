<script setup lang="ts">
import type { EventListItem, EventListPublicItem } from '~~/shared/types/events'
import { groupEventsByMonth } from '~~/shared/utils/event-list'

/**
 * Events nach Monaten, samt Platzhaltern, Ladefehler und leerer Liste. Die Monate kleben
 * unter allem, was die Seite darüber kleben lässt: Dessen Unterkante setzt sie als
 * `--event-list-top` am Container.
 */
const props = defineProps<{
  /** `null`, solange keine Liste da ist. */
  events: (EventListItem | EventListPublicItem)[] | null
  /** Laden fehlgeschlagen, zählt nur ohne Liste. */
  failed: boolean
  emptyText: string
}>()

defineEmits<{ retry: [] }>()

const months = computed(() => groupEventsByMonth(props.events ?? []))
const headingId = useId()
</script>

<template>
  <div>
    <template v-if="events?.length">
      <section
        v-for="month in months"
        :key="month.key"
        :aria-labelledby="`${headingId}-${month.key}`"
      >
        <h2
          :id="`${headingId}-${month.key}`"
          class="sticky top-(--event-list-top) z-10 border-b border-default bg-default pt-2.5 pr-[max(1rem,env(safe-area-inset-right))] pb-1.5 pl-[max(1rem,env(safe-area-inset-left))] text-base leading-[22px] tracking-normal text-default lg:px-4"
        >
          {{ month.label }}
        </h2>
        <ul>
          <li
            v-for="event in month.events"
            :key="event.id"
            class="border-b border-default"
          >
            <!-- `scroll-mt`: Mit Tastatur angesteuerte Zeilen bleiben nicht unter dem Monat liegen. -->
            <EventListRow
              :event="event"
              class="scroll-mt-[calc(var(--event-list-top)+39px)]"
            />
          </li>
        </ul>
      </section>
    </template>

    <div
      v-else-if="events"
      class="flex flex-col items-center gap-3 px-8 py-18 text-center"
    >
      <UIcon
        name="i-ph-calendar-x"
        class="size-10 text-muted"
      />
      <p class="font-semibold">
        {{ emptyText }}
      </p>
    </div>

    <div
      v-else-if="failed"
      role="alert"
      class="flex flex-col items-center gap-3 px-8 py-18 text-center"
    >
      <UIcon
        name="i-ph-wifi-slash"
        class="size-10 text-muted"
      />
      <div>
        <p class="font-semibold">
          Events konnten nicht geladen werden
        </p>
        <p class="mt-0.5 text-sm text-muted">
          Prüfe deine Verbindung und versuche es noch einmal.
        </p>
      </div>
      <UButton
        label="Erneut versuchen"
        class="h-11 px-4 text-base font-bold"
        @click="$emit('retry')"
      />
    </div>

    <EventListSkeleton v-else />
  </div>
</template>
