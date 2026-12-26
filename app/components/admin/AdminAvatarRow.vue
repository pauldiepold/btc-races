<script setup lang="ts">
import type { SystemStatus } from '~~/shared/types/system'
import { avatarActionLabel, avatarCounts, openAvatars } from '~~/shared/utils/member/avatar-run'
import { avatarCountsLabel, avatarRunLines } from '~~/shared/utils/admin/system-status'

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

const known = computed(() => ({ withoutImage: withoutImage.value, justLoaded: justLoaded.value }))
const open = computed(() => openAvatars(props.avatars.pending, known.value))

async function load() {
  await start(open.value)
  for (const { id } of run.value.withoutImage) withoutImage.value.add(id)
  for (const { id } of run.value.loaded) justLoaded.value.add(id)
  await props.reload()
}

const description = computed(() => running.value
  ? `${run.value.loaded.length} von ${total.value} geladen`
  : avatarCountsLabel(avatarCounts(props.avatars, known.value)),
)
const action = computed(() => running.value ? 'Anhalten' : avatarActionLabel(open.value, run.value))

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
