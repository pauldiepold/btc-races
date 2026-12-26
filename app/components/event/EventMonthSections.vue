<script setup lang="ts" generic="T extends { id: string | number }">
import type { EventMonth } from '~~/shared/utils/event/event-list'

/**
 * Monatsabschnitte einer Liste (`groupEventsByMonth`), die Zeile kommt in den Slot. Die Monate
 * kleben unter allem, was die Seite darüber kleben lässt: Dessen Unterkante setzt sie als
 * `--event-list-top`.
 */
defineProps<{ months: readonly EventMonth<T>[] }>()

defineSlots<{
  /** Eine Zeile, genau ein Element. `divider`: Es folgt noch eine im selben Monat. */
  default: (props: { entry: T, divider: boolean }) => unknown
}>()

const headingId = useId()
</script>

<template>
  <!-- Abstand zum vorigen Monat an der `section`: Im h2 würde er den klebenden Monat höher machen. -->
  <section
    v-for="month in months"
    :key="month.key"
    :aria-labelledby="`${headingId}-${month.key}`"
    class="not-first:mt-2.5"
  >
    <h2
      :id="`${headingId}-${month.key}`"
      tabindex="-1"
      class="sticky top-(--event-list-top) z-10 bg-default pt-3.5 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] text-sm leading-5 tracking-normal text-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary lg:px-4"
    >
      {{ month.label }}
    </h2>
    <ul>
      <!-- `scroll-mt` an der Zeile: Mit Tastatur angesteuert bleibt sie nicht unter dem Monat liegen. -->
      <li
        v-for="(entry, i) in month.entries"
        :key="entry.id"
        class="*:scroll-mt-[calc(var(--event-list-top)+34px)]"
      >
        <slot
          :entry="entry"
          :divider="i < month.entries.length - 1"
        />
      </li>
    </ul>
  </section>
</template>
