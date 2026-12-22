<script setup lang="ts">
import { NuxtLink } from '#components'

/**
 * Zeile einer Liste, meist antippbar: mit `to` ein Link, mit `@click` ein Button,
 * sonst reine Anzeige ohne Pfeil. Trennlinien setzt die Umgebung (`divide-y`).
 */
const { chevron = true } = defineProps<{
  title: string
  /** Kleine Zeile über dem Titel. */
  label?: string
  /** Kleine Zeile unter dem Titel. */
  description?: string
  icon?: string
  to?: string
  /** Öffnet `to` in einem neuen Tab. */
  external?: boolean
  /** Zeile in Rot, für Schritte, die etwas wegnehmen. */
  destructive?: boolean
  /** Pfeil am Ende; aus für Aktionen, nach denen man an Ort und Stelle bleibt. */
  chevron?: boolean
  /** Die Aktion läuft: Icon dreht sich, die Zeile ist so lange gesperrt. */
  loading?: boolean
  onClick?: (event: MouseEvent) => void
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
    class="flex min-h-13 w-full items-center gap-3 px-4 text-left"
    :class="[
      destructive ? 'text-error' : 'text-default',
      label || description ? 'py-3' : 'py-2',
      to || onClick ? 'transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary active:bg-accented' : '',
    ]"
    @click="onClick?.($event)"
  >
    <UIcon
      v-if="icon"
      :name="loading ? 'i-ph-circle-notch' : icon"
      class="size-[22px] shrink-0"
      :class="[destructive ? '' : 'text-muted', loading ? 'animate-spin motion-reduce:animate-none' : '']"
    />
    <span class="min-w-0 flex-1 wrap-anywhere">
      <span
        v-if="label"
        class="block text-sm text-muted"
      >{{ label }}</span>
      <span class="block font-semibold">{{ title }}</span>
      <span
        v-if="description"
        class="block text-sm text-muted"
      >{{ description }}</span>
    </span>
    <UIcon
      v-if="chevron && (to || onClick)"
      name="i-ph-caret-right"
      class="size-[18px] shrink-0 text-muted"
    />
  </component>
</template>
