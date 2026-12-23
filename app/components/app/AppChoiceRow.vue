<script setup lang="ts" generic="T extends string">
/**
 * Zeile mit einem Wert, den man in einem Sheet wählt. Ein Tipp auf eine Möglichkeit wählt sie und
 * schließt das Sheet. Der Eintrag mit `null` steht für „nichts gewählt“, sein Text erscheint grau.
 */
const props = defineProps<{
  /** Titel der Zeile und des Sheets. */
  title: string
  options: readonly { value: T | null, label: string }[]
  disabled?: boolean
}>()

const value = defineModel<T | null>({ required: true })

const open = ref(false)
const group = useTemplateRef<HTMLElement>('group')

const label = computed(() => props.options.find(option => option.value === value.value)?.label)

function choose(choice: T | null) {
  value.value = choice
  open.value = false
}

/** Pfeiltasten wandern nur: Wählen schließt das Sheet, das macht erst Enter oder die Leertaste. */
function moveFocus(event: KeyboardEvent, step: 1 | -1) {
  const radios = [...group.value?.querySelectorAll<HTMLElement>('[role="radio"]') ?? []]
  const index = radios.indexOf(event.target as HTMLElement)
  radios[(index + step + radios.length) % radios.length]?.focus()
}
</script>

<template>
  <AppListRow
    :title="title"
    :disabled="disabled"
    aria-haspopup="dialog"
    class="px-0!"
    @click="open = true"
  >
    <template #trailing>
      <span
        class="shrink-0 text-[15px]"
        :class="value === null ? 'text-muted' : 'text-default'"
      >{{ label }}</span>
    </template>
  </AppListRow>

  <AppSheet
    v-model:open="open"
    :title="title"
  >
    <!-- Zeilen über die volle Breite, der Innenabstand des Sheets gilt hier nicht -->
    <div
      ref="group"
      role="radiogroup"
      :aria-label="title"
      class="-mx-4 divide-y divide-accented border-t border-accented"
      @keydown.down.prevent="moveFocus($event, 1)"
      @keydown.up.prevent="moveFocus($event, -1)"
    >
      <button
        v-for="option in options"
        :key="option.value ?? ''"
        type="button"
        role="radio"
        :aria-checked="option.value === value"
        :tabindex="option.value === value ? 0 : -1"
        class="flex min-h-13 w-full items-center gap-3 px-4 py-2 text-left font-semibold transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary active:bg-accented"
        :class="option.value === value ? 'text-(--accent-text)' : 'text-default'"
        @click="choose(option.value)"
      >
        <span class="min-w-0 flex-1">{{ option.label }}</span>
        <UIcon
          v-if="option.value === value"
          name="i-ph-check"
          class="size-5 shrink-0"
        />
      </button>
    </div>
  </AppSheet>
</template>
