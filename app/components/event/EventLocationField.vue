<script setup lang="ts">
import { matchingLocations } from '~~/shared/utils/locations'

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
/** Mit den Pfeiltasten in der Liste unterwegs. */
let browsing = false

function onOpenChange(open: boolean) {
  menuOpen.value = open
  if (open) return
  typed.value = false
  browsing = false
}

function onInput() {
  typed.value = true
  browsing = false
}

/**
 * Beim Tippen markiert Nuxt UI von selbst den ersten Vorschlag, und Enter übernähme ihn anstelle des
 * eigenen Texts. Enter wählt deshalb nur, wenn man mit den Pfeiltasten in der Liste war. Sonst beendet
 * es die Eingabe, wie bei den anderen Feldern.
 */
function onEnter(event: KeyboardEvent) {
  if (event.isComposing || (menuOpen.value && browsing)) return
  event.preventDefault()
  event.stopPropagation()
  onOpenChange(false)
  ;(event.target as HTMLElement).blur()
}
</script>

<template>
  <div
    @keydown.enter.capture="onEnter"
    @keydown.up.capture="browsing = true"
    @keydown.down.capture="browsing = true"
  >
    <UInputMenu
      :id="id"
      v-model="location"
      mode="autocomplete"
      :open="menuOpen && matches.length > 0"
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
      class="w-full"
      :ui="{
        base: 'h-12 px-3 pe-3 text-base md:text-base ring-(--field-border)',
        trailing: 'hidden',
        content: 'bg-elevated ring-accented',
        item: 'min-h-11 items-center px-3 py-2 text-base',
        itemLabel: 'whitespace-normal wrap-anywhere',
        itemDescription: 'text-sm whitespace-normal wrap-anywhere text-(--surface-text-muted)',
      }"
      @input="onInput"
      @update:open="onOpenChange"
    />
  </div>
</template>
