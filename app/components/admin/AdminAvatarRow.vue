<script setup lang="ts">
import type { SystemStatus } from '~~/shared/types/system'
import { avatarCountsLabel, avatarRunLines } from '~~/shared/utils/system-status'

/** Fehlende und veraltete Profilbilder aus Campai laden, mit Fortschritt und Anhalten. */
const props = defineProps<{
  avatars: SystemStatus['avatars']
  reload: () => Promise<unknown>
}>()

const { running, stopping, total, run, start, stop } = useAvatarRun()

/** Was Campai nicht hat, merkt sich niemand: Beim nächsten Öffnen der Seite fehlt es wieder. */
const withoutImage = ref(new Set<number>())
/** Geladen, aber in `avatars` noch als fehlend geführt. */
const justLoaded = ref(new Set<number>())
watch(() => props.avatars, () => justLoaded.value.clear())

const open = computed(() => props.avatars.pending.filter(({ id }) => !withoutImage.value.has(id) && !justLoaded.value.has(id)))

async function load() {
  await start(open.value)
  for (const { id } of run.value.withoutImage) withoutImage.value.add(id)
  for (const { id } of run.value.loaded) justLoaded.value.add(id)
  await props.reload()
}

const description = computed(() => {
  if (running.value) return `${run.value.loaded.length} von ${total.value} geladen`
  const outdated = open.value.filter(person => person.outdated).length
  return avatarCountsLabel({
    loaded: props.avatars.loaded + justLoaded.value.size,
    missing: open.value.length - outdated,
    outdated,
    withoutImage: withoutImage.value.size,
  })
})

const action = computed(() => {
  if (running.value) return 'Anhalten'
  if (!open.value.length) return 'Alle geladen'
  const failed = new Set(run.value.failed.map(({ person }) => person.id))
  return open.value.every(({ id }) => failed.has(id)) ? 'Nochmal' : `${open.value.length} laden`
})

const processed = computed(() => run.value.loaded.length + run.value.withoutImage.length + run.value.failed.length)
const lines = computed(() => running.value ? [] : avatarRunLines(run.value))
</script>

<template>
  <AdminActionRow
    icon="i-ph-user-circle"
    title="Profilbilder"
    :description="description"
    :action="action"
    :loading="running && stopping"
    :disabled="!running && !open.length"
    :lines="lines"
    @action="running ? stop() : load()"
  >
    <span
      v-if="running"
      role="progressbar"
      aria-label="Profilbilder laden"
      :aria-valuenow="processed"
      aria-valuemin="0"
      :aria-valuemax="total"
      class="mt-2.5 mb-1 block h-1.5 overflow-hidden rounded-full bg-accented"
    >
      <span
        class="block h-full rounded-full bg-primary transition-[width] duration-200 motion-reduce:transition-none"
        :style="{ width: `${processed / total * 100}%` }"
      />
    </span>
  </AdminActionRow>
</template>
