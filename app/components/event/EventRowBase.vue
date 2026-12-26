<script setup lang="ts">
import { NuxtLink } from '#components'
import type { EventBasics } from '~~/shared/types/events'
import { eventRowWhen, shortEventLocation, type EventRowDetail } from '~~/shared/utils/event/event-list'
import { eventTypeCapabilities } from '~~/shared/utils/event/event-types/capabilities'
import type { RegistrationStatus } from '~~/shared/utils/registration/registration'
import { REGISTRATION_LIST_LABELS } from '~~/shared/utils/registration/registration-ui'
import { eventCategoryLabels } from '~~/shared/utils/registration/registration'

/**
 * Zeile eines Events mit Datumsspalte (erster Tag), Name, Status-Icon, Icon der Art, Startzeit oder
 * Zeitraum, Ort und Angaben. Was darin steht, bestimmt die Zeile der jeweiligen Liste (Vorbild `EventListRow`). Mit `id` ist die
 * ganze Zeile ein Link, sonst reine Anzeige (`EventLadvPreview`). Daher nur Fließelemente (`span`), auch in den Slots.
 * Sie ist `relative` wegen des `sr-only`-Texts: Ohne diesen Bezug wirkt `overflow-anchor: none`
 * am Dokument nicht mehr, und die Liste verrutscht beim Filtern (`change` in `useListFilter`).
 * Ändern sich Höhen, `EventMonthSkeleton` nachziehen.
 */
const props = defineProps<{
  event: Pick<EventBasics, 'type' | 'name' | 'date' | 'endDate' | 'startTime' | 'location' | 'cancelledAt'> & { id?: string }
  today: Date
  /** Status als Icon, `null` ohne. Bei abgesagten Events entfällt es immer. */
  status: RegistrationStatus | null
  /** Dritte Zeile. Leer und ohne Slot `badge` entfällt sie. */
  details: readonly EventRowDetail[]
  /** Trennlinie zur nächsten Zeile, sie beginnt am Text. */
  divider: boolean
  /** Monat unter dem Tag, wo ihn keine Überschrift nennt. */
  showMonth?: boolean
}>()

defineSlots<{
  /** Rechts neben Startzeit oder Zeitraum und Ort */
  aside?: () => unknown
  /** Etikett vor den Angaben. Nur übergeben, wenn es eins gibt: Es macht die dritte Zeile höher. */
  badge?: () => unknown
}>()

const STATUS_ICONS: Record<RegistrationStatus, { icon: string, class: string }> = {
  registered: { icon: 'i-ph-check-circle-fill', class: 'text-(--status-positive)' },
  yes: { icon: 'i-ph-check-circle-fill', class: 'text-(--status-positive)' },
  maybe: { icon: 'i-ph-question-fill', class: 'text-muted' },
  canceled: { icon: 'i-ph-x-circle-fill', class: 'text-muted' },
  no: { icon: 'i-ph-x-circle-fill', class: 'text-muted' },
}

const category = computed(() => eventTypeCapabilities[props.event.type].category)
const when = computed(() => eventRowWhen(props.event))
const location = computed(() => shortEventLocation(props.event.location))
const statusIcon = computed(() => !props.event.cancelledAt && props.status
  ? { ...STATUS_ICONS[props.status], label: REGISTRATION_LIST_LABELS[props.status] }
  : null)
</script>

<template>
  <component
    :is="event.id ? NuxtLink : 'div'"
    :to="event.id ? `/${event.id}` : undefined"
    class="relative flex gap-3.5 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] text-default lg:px-4"
    :class="{ 'transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary active:bg-accented': event.id }"
  >
    <EventDayColumn
      :date="event.date"
      :today="today"
      :show-month="showMonth"
      class="-ml-[3px] w-[34px] pt-4"
    />

    <!-- Schlanker Trenner, gelb nur bei Wettkämpfen. Die negativen Ränder halten den Text an seiner Stelle. -->
    <span
      aria-hidden="true"
      class="-mx-1.5 my-[19px] w-px shrink-0"
      :class="category === 'competition' ? 'bg-primary' : 'bg-(--ui-border-accented)'"
    />

    <span
      class="min-w-0 flex-1 py-4 text-sm leading-5 text-muted"
      :class="{ 'border-b border-default': divider }"
    >
      <span class="flex items-start gap-2 text-[17px] leading-[23px] font-semibold">
        <span class="sr-only">{{ `${eventCategoryLabels[category]}: ` }}</span>
        <span
          class="min-w-0 flex-1 text-pretty wrap-break-word"
          :class="event.cancelledAt ? 'line-through' : 'text-default'"
        >{{ event.name }}</span>
        <span
          v-if="statusIcon"
          role="img"
          :aria-label="statusIcon.label"
          :title="statusIcon.label"
          class="mt-[1.5px] flex shrink-0"
          :class="statusIcon.class"
        >
          <UIcon
            :name="statusIcon.icon"
            class="size-5"
          />
        </span>
      </span>

      <span
        v-if="when || location || $slots.aside"
        class="mt-0.5 flex items-center gap-2.5"
      >
        <!-- Die Art steht für Screenreader schon vor dem Namen. -->
        <UIcon
          :name="eventCategoryIcons[category]"
          aria-hidden="true"
          class="-mr-1 size-4 shrink-0"
        />
        <span class="min-w-0 flex-1 truncate">
          <span
            v-if="when"
            class="font-semibold"
            :class="{ 'text-default': !event.cancelledAt }"
          >{{ when }}</span>
          <template v-if="when && location"> · </template>
          {{ location }}
        </span>
        <slot name="aside" />
      </span>

      <span
        v-if="details.length || $slots.badge"
        class="flex items-start gap-2"
        :class="$slots.badge ? 'mt-1' : 'mt-0.5'"
      >
        <slot name="badge" />
        <EventRowDetails
          :details="details"
          class="min-w-0 flex-1"
        />
      </span>
    </span>
  </component>
</template>
