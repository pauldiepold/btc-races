<script setup lang="ts">
import { NuxtLink } from '#components'
import type { EventBasics } from '~~/shared/types/events'
import { atNoon, shortMonthLabel } from '~~/shared/utils/calendar-day'
import { eventDayColumn, eventRowWhen, shortEventLocation, type EventRowDetail } from '~~/shared/utils/event-list'
import { eventTypeCapabilities } from '~~/shared/utils/event-types/capabilities'
import type { RegistrationStatus } from '~~/shared/utils/registration'

/**
 * Zeile eines Events mit Datumsspalte (erster Tag), Name, Status-Icon, Startzeit oder Zeitraum, Ort und Angaben. Was darin
 * steht, bestimmt die Zeile der jeweiligen Liste (Vorbild `EventListRow`). Mit `id` ist die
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

const STATUS_ICONS: Record<RegistrationStatus, { icon: string, label: string, class: string }> = {
  registered: { icon: 'i-ph-check-circle-fill', label: 'Angemeldet', class: 'text-(--status-positive)' },
  yes: { icon: 'i-ph-check-circle-fill', label: 'Dabei', class: 'text-(--status-positive)' },
  maybe: { icon: 'i-ph-question-fill', label: 'Vielleicht', class: 'text-muted' },
  canceled: { icon: 'i-ph-x-circle-fill', label: 'Abgemeldet', class: 'text-muted' },
  no: { icon: 'i-ph-x-circle-fill', label: 'Nicht dabei', class: 'text-muted' },
}

const DETAIL_CLASSES: Record<EventRowDetail['tone'], string> = {
  muted: '',
  negative: 'font-semibold text-(--status-negative)',
  warning: 'font-semibold text-(--status-tentative)',
  strong: 'font-semibold text-default',
}

const category = computed(() => eventTypeCapabilities[props.event.type].category)
const day = computed(() => eventDayColumn(props.event.date, props.today))
const when = computed(() => eventRowWhen(props.event))
const location = computed(() => shortEventLocation(props.event.location))
const statusIcon = computed(() => !props.event.cancelledAt && props.status ? STATUS_ICONS[props.status] : null)
</script>

<template>
  <component
    :is="event.id ? NuxtLink : 'div'"
    :to="event.id ? `/${event.id}` : undefined"
    class="relative flex gap-3.5 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] text-default lg:px-4"
    :class="{ 'transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary active:bg-accented': event.id }"
  >
    <span class="w-[34px] shrink-0 pt-[13px] text-center font-display">
      <!-- „Heute“ ist 4 px niedriger, die gelbe Fläche 4 px höher: So bleibt jede Zeile gleich hoch. -->
      <span
        class="-mx-1.5 block text-[13px] font-medium"
        :class="day.isToday ? 'leading-[14px] text-(--accent-text)' : 'leading-[18px] text-muted'"
      >{{ day.weekday }}</span>
      <span
        class="block text-2xl font-bold tabular-nums"
        :class="day.isToday ? 'rounded-md bg-primary leading-8 text-on-primary' : 'leading-7'"
      >{{ day.day }}</span>
      <span
        v-if="showMonth && event.date"
        class="block text-[13px] leading-[18px] font-medium text-muted"
      >{{ shortMonthLabel(atNoon(event.date)) }}</span>
    </span>

    <span
      class="min-w-0 flex-1 py-[13px] text-sm leading-5 text-muted"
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
        <!-- Umbruch nur zwischen den Angaben und in Aufzählungen, der Punkt bleibt am Zeilenende. -->
        <span class="min-w-0 flex-1 wrap-break-word">
          <template
            v-for="(detail, i) in details"
            :key="i"
          ><span :class="{ 'whitespace-nowrap': !detail.breakable }"><UIcon
            v-if="detail.check"
            name="i-ph-check"
            class="mr-1 size-[15px] align-[-2px]"
          /><span :class="DETAIL_CLASSES[detail.tone]">{{ detail.text }}</span>{{ i < details.length - 1 ? '\u00A0·' : '' }}</span>{{ ' ' }}</template>
        </span>
      </span>
    </span>
  </component>
</template>
