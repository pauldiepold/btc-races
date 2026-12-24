<script setup lang="ts">
import { NuxtLink } from '#components'

/**
 * Zeile einer Liste, meist antippbar: mit `to` ein Link, mit `@click` ein Button,
 * sonst reine Anzeige ohne Pfeil. Trennlinien setzt die Umgebung (`divide-y`).
 * Inhalt der Slots nur als Fließelemente (`span`), er liegt oft in einem Button.
 */
const { chevron = true, iconTone = 'muted', expanded = undefined } = defineProps<{
  title: string
  /** Kleine Zeile über dem Titel. */
  label?: string
  /** Kleine Zeile unter dem Titel. */
  description?: string
  icon?: string
  /** `accent`: Icon in der Akzentfarbe. */
  iconTone?: 'muted' | 'accent'
  /** Leichter, für Aufzählungen von Links: Titel in 500, kleinere Icons, weniger hoch. */
  light?: boolean
  to?: string
  /** Öffnet `to` in einem neuen Tab, am Ende steht dann ein schräger Pfeil. */
  external?: boolean
  /** Zeile in Rot, für Schritte, die etwas wegnehmen. */
  destructive?: boolean
  /** Pfeil am Ende; aus für Aktionen, nach denen man an Ort und Stelle bleibt. */
  chevron?: boolean
  /** Die Zeile klappt etwas direkt unter sich auf: Der Pfeil zeigt dann nach unten. */
  expanded?: boolean
  /** Icon und Zeilenende stehen oben statt in der Mitte, wenn die Zeile nach unten wächst. */
  alignTop?: boolean
  /** Die Aktion läuft: Icon dreht sich, die Zeile ist so lange gesperrt. */
  loading?: boolean
  onClick?: (event: MouseEvent) => void
}>()

defineSlots<{
  /** Der Titel, wenn ein Teil davon anders aussieht. Vorgelesen wird, was hier steht. */
  title?: () => unknown
  /** Vor dem Text statt des Icons, etwa ein Avatar. */
  leading?: () => unknown
  /** Neben dem Titel. */
  badge?: () => unknown
  /** Weitere Zeilen unter der Beschreibung. */
  default?: () => unknown
  /** Am Ende der Zeile, vor dem Pfeil: ein Wert oder, in reinen Info-Zeilen, ein Bedienelement. */
  trailing?: () => unknown
}>()
</script>

<template>
  <component
    :is="to ? NuxtLink : onClick ? 'button' : 'div'"
    :to="to"
    :target="to && external ? '_blank' : undefined"
    :rel="to && external ? 'noopener noreferrer' : undefined"
    :type="!to && onClick ? 'button' : undefined"
    :disabled="!to && onClick && loading ? true : undefined"
    :aria-busy="loading || undefined"
    :aria-expanded="expanded"
    class="relative flex w-full gap-3 px-4 text-left"
    :class="[
      alignTop ? 'items-start' : 'items-center',
      destructive ? 'text-error' : 'text-default',
      light ? 'min-h-12' : 'min-h-13',
      !light && (label || description || $slots.leading) ? 'py-3' : 'py-2',
      to || onClick ? 'transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary active:bg-accented' : '',
    ]"
    @click="onClick?.($event)"
  >
    <slot name="leading">
      <UIcon
        v-if="icon"
        :name="loading ? 'i-ph-circle-notch' : icon"
        class="shrink-0"
        :class="[light ? 'size-5' : 'size-[22px]', alignTop ? 'mt-0.5' : '', destructive ? '' : iconTone === 'accent' ? 'text-primary' : 'text-muted', loading ? 'animate-spin motion-reduce:animate-none' : '']"
      />
    </slot>
    <span class="min-w-0 flex-1 wrap-anywhere">
      <span
        v-if="label"
        class="block text-sm text-muted"
      >{{ label }}</span>
      <span
        :class="[light ? 'font-medium' : 'font-semibold', $slots.badge ? 'flex flex-wrap items-center gap-x-2' : 'block']"
      ><slot name="title">{{ title }}</slot><slot name="badge" /></span>
      <span
        v-if="description"
        class="block text-sm text-muted"
      >{{ description }}</span>
      <slot />
      <span
        v-if="to && external"
        class="sr-only"
      >(öffnet in neuem Tab)</span>
    </span>
    <slot name="trailing" />
    <UIcon
      v-if="chevron && (to || onClick)"
      :name="to && external ? 'i-ph-arrow-up-right' : 'i-ph-caret-right'"
      class="shrink-0 text-muted"
      :class="[light ? 'size-4' : 'size-[18px]', expanded === undefined ? '' : 'transition-transform duration-200 ease-out motion-reduce:transition-none', expanded ? 'rotate-90' : '']"
    />
  </component>
</template>
