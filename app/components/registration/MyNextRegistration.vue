<script setup lang="ts">
import type { MyRegistration } from '~~/shared/types/events'
import { eventDateBlock } from '~~/shared/utils/event/event-date-block'
import { shortEventLocation } from '~~/shared/utils/event/event-list'
import { eventTypeCapabilities } from '~~/shared/utils/event/event-types/capabilities'
import { formatEventSchedule } from '~~/shared/utils/event/events'
import { myRegistrationDetails } from '~~/shared/utils/registration/my-registrations'
import { eventCategoryLabels } from '~~/shared/utils/registration/registration'

/**
 * „Als Nächstes“: die nächste eigene Anmeldung groß über den Monaten (`splitNextRegistration`).
 * Die ganze Fläche ist ein Link, daher nur Fließelemente (`span`). Ändern sich Höhen,
 * `MyNextRegistrationSkeleton` nachziehen.
 */
const props = defineProps<{
  registration: MyRegistration
  today: Date
}>()

const headingId = useId()

const event = computed(() => props.registration.event)
/** Eigene Anmeldungen kennen keine Dauer. */
const timing = computed(() => ({ ...event.value, duration: null }))
const dateBlock = computed(() => eventDateBlock(timing.value, props.today))
const schedule = computed(() => formatEventSchedule(timing.value))
const category = computed(() => eventCategoryLabels[eventTypeCapabilities[event.value.type].category])
const location = computed(() => shortEventLocation(event.value.location))
const details = computed(() => myRegistrationDetails(props.registration, props.today))
</script>

<template>
  <section :aria-labelledby="headingId">
    <!-- Wie ein Monat (`EventMonthSections`), klebt aber nicht -->
    <h2
      :id="headingId"
      tabindex="-1"
      class="pt-3.5 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] text-sm leading-5 tracking-normal text-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary lg:px-4"
    >
      Als Nächstes
    </h2>
    <NuxtLink
      :to="`/${event.id}`"
      class="relative flex scroll-mt-(--event-list-top) items-start gap-3.5 border-b border-accented pt-3 pr-[max(1rem,env(safe-area-inset-right))] pb-5 pl-[max(1rem,env(safe-area-inset-left))] text-[15px] leading-[21px] text-muted transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary active:bg-accented lg:px-4"
    >
      <EventDateTile :tile="dateBlock" />

      <span class="min-w-0 flex-1">
        <span class="flex items-start gap-2">
          <span class="sr-only">{{ `${category}: ` }}</span>
          <span class="min-w-0 flex-1 font-display text-[21px] leading-[26px] font-bold text-pretty wrap-break-word text-default">{{ event.name }}</span>
          <!-- Wer hier steht, ist angemeldet. Nur „Vielleicht“ bekommt ein Icon. -->
          <span
            v-if="registration.status === 'maybe'"
            role="img"
            aria-label="Vielleicht"
            title="Vielleicht"
            class="mt-0.75 flex shrink-0"
          >
            <UIcon
              name="i-ph-question-fill"
              class="size-5"
            />
          </span>
        </span>

        <span class="sr-only">{{ schedule }}</span>
        <span
          aria-hidden="true"
          class="mt-1 block"
        ><span class="font-semibold text-default">{{ dateBlock.title }}</span><template v-if="dateBlock.subtitle"> · {{ dateBlock.subtitle }}</template></span>

        <span
          v-if="location"
          class="block truncate"
        >{{ location }}</span>

        <EventRowDetails
          v-if="details.length"
          :details="details"
          class="mt-0.5 block text-sm leading-5"
        />
      </span>
    </NuxtLink>
  </section>
</template>
