<script setup lang="ts">
import type { RegistrationDetail } from '~~/shared/types/events'
import { getRegistrationLadvIndicator } from '~~/shared/utils/ladv-diff'
import { compareDisciplines, ladvAgeClassLabel, ladvDisciplineLabel } from '~~/shared/utils/ladv-labels'

/** Eine Person im Anmeldungen-Sheet. Antippbar für Coaches und für die eigene Notiz. */
const props = defineProps<{
  registration: RegistrationDetail
  own: boolean
  /** Zeigt den LADV-Status. */
  coach?: boolean
  canEditNote?: boolean
}>()

const emit = defineEmits<{ select: [trigger: HTMLElement] }>()

const name = computed(() => props.own
  ? 'Du'
  : [props.registration.firstName, props.registration.lastName].filter(Boolean).join(' ') || 'Unbekannt',
)

const disciplines = computed(() => [...props.registration.wishDisciplines]
  .sort(compareDisciplines)
  .map(d => `${ladvDisciplineLabel(d.discipline)} · ${ladvAgeClassLabel(d.ageClass)}`)
  .join(', ') || undefined,
)

const LADV_ICONS = {
  ok: { icon: 'i-ph-check-circle-fill', label: 'In LADV erledigt', class: 'text-(--status-positive)' },
  todo: { icon: 'i-ph-warning-circle-fill', label: 'LADV-Todo offen', class: 'text-(--status-tentative)' },
}

const ladv = computed(() => {
  const indicator = props.coach ? getRegistrationLadvIndicator(props.registration) : 'none'
  return indicator === 'none' ? null : LADV_ICONS[indicator]
})

const action = computed(() => props.coach || props.canEditNote
  ? {
      'onClick': (event: MouseEvent) => emit('select', event.currentTarget as HTMLElement),
      'aria-haspopup': 'dialog' as const,
    }
  : {},
)
</script>

<template>
  <AppListRow
    :title="name"
    :description="disciplines"
    :chevron="coach"
    v-bind="action"
  >
    <template #leading>
      <RegistrationAvatar
        :person="registration"
        :own="own"
        class="size-10 self-start text-sm"
      />
    </template>
    <template
      v-if="ladv"
      #trailing
    >
      <UTooltip :text="ladv.label">
        <span
          role="img"
          :aria-label="ladv.label"
          class="flex shrink-0"
          :class="ladv.class"
        >
          <UIcon
            :name="ladv.icon"
            class="size-5"
          />
        </span>
      </UTooltip>
    </template>
    <span
      v-if="registration.notes"
      class="mt-0.5 block text-sm whitespace-pre-line"
    >„{{ registration.notes }}“</span>
    <span
      v-if="canEditNote"
      class="mt-1 flex items-center gap-1.5 text-sm font-semibold"
    >
      <UIcon
        name="i-ph-pencil-simple"
        class="size-4 shrink-0"
      />
      {{ registration.notes ? 'Notiz ändern' : 'Notiz hinzufügen' }}
    </span>
  </AppListRow>
</template>
