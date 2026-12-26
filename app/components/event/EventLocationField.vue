<script setup lang="ts">
import { matchingLocations } from '~~/shared/utils/location/locations'

/**
 * Ort eines Events: ein Textfeld, das beim Antippen die festen Orte anbietet. Jeder andere Text geht
 * auch. Laden sie nicht, bleibt es ein einfaches Textfeld.
 */
defineProps<{
  id: string
  readonly: boolean
  placeholder?: string
}>()

const location = defineModel<string>({ required: true })

const { locations } = useFixedLocations()

// Beim Antippen stehen alle da, auch wenn schon ein Ort eingetragen ist. Gefiltert wird erst beim Tippen.
const typed = ref(false)
const matches = computed(() => matchingLocations(locations.value ?? [], typed.value ? location.value : '')
  .map(({ name, address }) => ({ name, address: address ?? undefined })))

const menuOpen = ref(false)
const isListShown = computed(() => menuOpen.value && matches.value.length > 0)

/**
 * Mit der Tastatur in der Liste unterwegs. Nuxt UI markiert beim Öffnen und Tippen von selbst den ersten
 * Vorschlag, und Enter übernähme ihn anstelle des eigenen Texts. Bis dahin gilt deshalb keiner als markiert.
 */
const browsing = ref(false)

function onOpenChange(open: boolean) {
  menuOpen.value = open
  if (open) return
  typed.value = false
  browsing.value = false
}

function onInput() {
  typed.value = true
  browsing.value = false
}

/** Ohne sichtbare Liste meldet Nuxt UI das Verlassen des Felds nicht. */
function onFocusout() {
  if (!isListShown.value) onOpenChange(false)
}

function onKeydown(event: KeyboardEvent) {
  if (event.isComposing) return
  if (event.key === 'Enter' && !(isListShown.value && browsing.value)) {
    // Beendet die Eingabe, wie bei den anderen Feldern.
    stop(event)
    onOpenChange(false)
    ;(event.target as HTMLElement).blur()
  }
  else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
    // Der erste Schritt führt zum ersten Vorschlag. Er ist schon markiert, Nuxt UI spränge zum zweiten.
    const startsAtFirst = event.key === 'ArrowDown' && isListShown.value && !browsing.value
    if (startsAtFirst && document.querySelector('[role="option"][data-highlighted]')) stop(event)
    browsing.value = true
  }
}

function stop(event: KeyboardEvent) {
  event.preventDefault()
  event.stopPropagation()
}
</script>

<template>
  <div
    @keydown.capture="onKeydown"
    @focusout="onFocusout"
  >
    <UInputMenu
      :id="id"
      v-model="location"
      mode="autocomplete"
      :open="isListShown"
      :items="matches"
      value-key="name"
      label-key="name"
      description-key="address"
      ignore-filter
      :open-on-click="!readonly"
      :open-on-focus="!readonly"
      :readonly="readonly"
      :placeholder="placeholder"
      autocomplete="off"
      enterkeyhint="done"
      v-bind="browsing ? {} : { 'aria-activedescendant': '' }"
      class="w-full"
      :ui="{
        base: 'h-12 px-3 pe-3 text-base md:text-base ring-(--field-border)',
        trailing: 'hidden',
        content: 'bg-elevated ring-accented',
        item: [
          'min-h-11 items-center px-3 py-2 text-base',
          browsing
            ? 'data-highlighted:not-data-disabled:before:bg-accented'
            : 'data-highlighted:not-data-disabled:before:bg-transparent data-highlighted:not-data-disabled:hover:before:bg-accented',
        ],
        itemLabel: 'whitespace-normal wrap-anywhere',
        itemDescription: 'text-sm whitespace-normal wrap-anywhere text-(--surface-text-muted)',
      }"
      @input="onInput"
      @update:open="onOpenChange"
    />
  </div>
</template>
