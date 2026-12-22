<script setup lang="ts">
import type { RegistrationDisciplinePair } from '~~/shared/types/db'
import { setAgeClass, toggleDiscipline, type DisciplineOption } from '~~/shared/utils/discipline-selection'
import { ladvAgeClassLabel, ladvDisciplineLabel } from '~~/shared/utils/ladv-labels'

/**
 * Disziplinauswahl: eine Checkbox-Zeile je Disziplin, rechts die Altersklasse. Die Zeilen
 * liefert `disciplineOptions`. Sie sind 16 px eingerückt und für die volle Breite gedacht.
 */
const { readonly = false, deselected = [], deselectedLabel = 'Abgewählt', disabled = false } = defineProps<{
  options: DisciplineOption[]
  /** Zeigt nur die ausgewählten Disziplinen und `deselected`, ohne Bedienelemente. */
  readonly?: boolean
  /** Nicht gewählt, bei `readonly` aber trotzdem gezeigt und als abgewählt erkennbar. */
  deselected?: readonly RegistrationDisciplinePair[]
  /** Zusatz an den Zeilen aus `deselected`; leer, wenn schon der Slot `status` es sagt. */
  deselectedLabel?: string
  /** Sperrt die Eingaben, etwa während gespeichert wird. */
  disabled?: boolean
}>()

const selection = defineModel<RegistrationDisciplinePair[]>({ required: true })

defineSlots<{
  /** Zusatz unter dem Namen, etwa der LADV-Zustand. `ageClass` ist `null`, wenn die Disziplin nicht gewählt ist. */
  status?: (props: { discipline: string, ageClass: string | null }) => unknown
}>()

const selected = (option: DisciplineOption) => selection.value.find(d => d.discipline === option.discipline)

function offerHint(option: DisciplineOption) {
  if (!option.offered) return 'Nicht mehr ausgeschrieben'
  const ageClass = selected(option)?.ageClass
  return option.ageClasses.some(a => a.value === ageClass && !a.offered) ? 'Altersklasse nicht mehr ausgeschrieben' : null
}
</script>

<template>
  <ul
    v-if="readonly"
    aria-label="Disziplinen"
    class="divide-y divide-default border-y border-default"
  >
    <li
      v-for="(pair, index) in selection"
      :key="index"
      class="flex min-h-[50px] items-center gap-3 px-4 py-1.5"
    >
      <div class="min-w-0 flex-1 leading-snug">
        <p class="font-display font-semibold">
          {{ ladvDisciplineLabel(pair.discipline) }}
        </p>
        <slot
          name="status"
          :discipline="pair.discipline"
          :age-class="pair.ageClass"
        />
      </div>
      <span class="shrink-0 text-muted">{{ ladvAgeClassLabel(pair.ageClass) }}</span>
    </li>
    <li
      v-for="(pair, index) in deselected"
      :key="`deselected-${index}`"
      class="flex min-h-[50px] items-center gap-3 px-4 py-1.5"
    >
      <div class="min-w-0 flex-1 leading-snug">
        <p class="font-display text-muted">
          {{ ladvDisciplineLabel(pair.discipline) }}
        </p>
        <slot
          name="status"
          :discipline="pair.discipline"
          :age-class="null"
        />
        <p
          v-if="deselectedLabel"
          class="text-sm text-(--status-tentative)"
        >
          {{ deselectedLabel }}
        </p>
      </div>
      <span class="shrink-0 text-muted">{{ ladvAgeClassLabel(pair.ageClass) }}</span>
    </li>
  </ul>

  <div
    v-else
    role="group"
    aria-label="Disziplinen"
    class="divide-y divide-default border-y border-default"
  >
    <div
      v-for="option in options"
      :key="option.discipline"
      class="flex min-h-[50px] items-center gap-3 px-4"
    >
      <!-- `before`: Die ganze Zeile links der Altersklasse ist antippbar. -->
      <UCheckbox
        :model-value="!!selected(option)"
        :disabled="disabled"
        size="xl"
        class="min-w-0 flex-1 items-center self-stretch py-1.5"
        :ui="{
          base: 'size-[22px]',
          icon: 'text-on-primary',
          wrapper: 'ms-3 min-w-0',
          label: 'cursor-pointer leading-snug before:absolute before:inset-0',
        }"
        @update:model-value="selection = toggleDiscipline(selection, option)"
      >
        <template #label>
          <span class="block font-display font-semibold">{{ option.label }}</span>
          <slot
            name="status"
            :discipline="option.discipline"
            :age-class="selected(option)?.ageClass ?? null"
          />
          <span
            v-if="offerHint(option)"
            class="block text-sm text-(--status-tentative)"
          >{{ offerHint(option) }}</span>
        </template>
      </UCheckbox>
      <USelect
        v-if="selected(option)"
        :model-value="selected(option)!.ageClass"
        :items="option.ageClasses"
        :disabled="disabled"
        :color="selected(option)!.ageClass ? 'primary' : 'warning'"
        :highlight="!selected(option)!.ageClass"
        :aria-label="`Altersklasse ${option.label}`"
        placeholder="Altersklasse"
        size="xl"
        class="h-11 max-w-[50%] shrink-0"
        :ui="{ content: 'w-auto min-w-(--reka-select-trigger-width) max-w-(--reka-select-content-available-width) lining-nums' }"
        @update:model-value="selection = setAgeClass(selection, option.discipline, $event)"
      />
    </div>
  </div>
</template>
