<script setup lang="ts" generic="T extends string">
/**
 * Filterleiste einer Liste: mobil schwebend über der Navigation, am Desktop eine Zeile mit
 * Suchfeld (`v-model:search`), die unter dem Header klebt. Muss dafür direkt in der Spalte der
 * Liste liegen. Mobil sitzt die Suche in der Kopfleiste, ohne Einträge fehlt die Leiste dort
 * ganz. Den Leerraum am Seitenende (mobil) und die Oberkante der Liste (Desktop) stellt die
 * Seite ein.
 */
const props = defineProps<{
  /** Suchbegriff, für `v-model:search`. Ohne Angabe gibt es kein Suchfeld. */
  search?: string
  /** Mit `iconOnly` steht mobil nur das Icon da, `label` bleibt die Beschriftung. */
  options: readonly { value: T, label: string, icon?: string, iconOnly?: boolean }[]
  /** Name der Gruppe für Screenreader */
  optionsLabel: string
  /** Der gewählte Eintrag, bei Filtern, die zusammen gelten, alle gewählten */
  selected: T | null | readonly T[]
  /** Beschriftung des Suchfelds */
  searchLabel?: string
  searchPlaceholder?: string
}>()

const emit = defineEmits<{
  /** Tipp auf einen Eintrag, auch auf den gewählten. */
  'toggle': [value: T]
  'update:search': [value: string]
}>()

defineSlots<{
  /** Weitere Buttons hinter den Einträgen */
  default?: () => unknown
}>()

const isSelected = (value: T) => Array.isArray(props.selected) ? props.selected.includes(value) : props.selected === value

const searchField = useTemplateRef('searchField')

function clearSearch() {
  emit('update:search', '')
  searchField.value?.inputRef?.focus()
}

const { visible: navVisible, typing } = useNavBarVisibility()
</script>

<template>
  <AppFloating
    :raised="navVisible"
    :away="typing"
    class="z-30 px-[max(1rem,env(safe-area-inset-left),env(safe-area-inset-right))] lg:pointer-events-auto lg:sticky lg:top-(--ui-header-height) lg:bottom-auto lg:bg-default lg:px-4"
    :class="options.length ? '' : 'max-lg:hidden'"
  >
    <div class="pointer-events-auto flex h-12 w-full max-w-(--app-column-width) items-center rounded-full p-px max-lg:floating-surface lg:h-15 lg:gap-2 lg:p-0">
      <div
        v-if="options.length"
        role="group"
        :aria-label="optionsLabel"
        class="flex flex-auto items-center lg:flex-none lg:gap-1.5"
      >
        <button
          v-for="{ value, label, icon, iconOnly } in options"
          :key="value"
          type="button"
          :aria-pressed="isSelected(value)"
          class="flex h-11 items-center justify-center gap-[5px] rounded-full text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none lg:h-9 lg:flex-none lg:gap-1.5 lg:rounded-md lg:border lg:px-[11px]"
          :class="[
            isSelected(value)
              ? 'bg-(--accent-bg-strong) text-(--accent-text) lg:border-primary lg:bg-(--accent-bg)'
              : 'text-default lg:border-accented lg:hover:bg-muted',
            iconOnly ? 'max-lg:w-11 max-lg:shrink-0' : 'flex-auto px-1.5',
          ]"
          @click="emit('toggle', value)"
        >
          <UIcon
            v-if="icon"
            :name="icon"
            class="shrink-0 lg:size-[17px]"
            :class="iconOnly ? 'size-[22px]' : 'size-4'"
          />
          <span :class="iconOnly ? 'max-lg:sr-only' : ''">{{ label }}</span>
        </button>
      </div>
      <template v-if="$slots.default">
        <span
          v-if="options.length"
          aria-hidden="true"
          class="mx-0.5 h-5 shrink-0 border-l border-accented lg:hidden"
        />
        <slot />
      </template>
      <UInput
        v-if="search !== undefined"
        ref="searchField"
        :model-value="search"
        type="search"
        icon="i-ph-magnifying-glass"
        :aria-label="searchLabel"
        :placeholder="searchPlaceholder"
        class="min-w-0 flex-1 max-lg:hidden"
        :ui="{ base: 'h-9 text-sm [&::-webkit-search-cancel-button]:hidden', leadingIcon: 'size-[18px] text-muted', trailing: 'pe-0' }"
        @update:model-value="emit('update:search', $event ?? '')"
      >
        <template
          v-if="search"
          #trailing
        >
          <UButton
            icon="i-ph-x"
            aria-label="Suche leeren"
            color="neutral"
            variant="link"
            size="sm"
            class="size-9 justify-center"
            @click="clearSearch"
          />
        </template>
      </UInput>
    </div>
  </AppFloating>
</template>
