<script setup lang="ts">
import type { NotificationChannel } from '~~/shared/types/notifications'
import type { NotificationTopicState } from '~~/shared/utils/notification/notification-topics'

/** Erklärt ein Thema und schaltet seine Kanäle. Änderungen gelten sofort. */
const { topic, hasPushDevice } = defineProps<{
  topic: NotificationTopicState
  /** Das Mitglied hat mindestens ein Gerät mit Push, nicht unbedingt dieses. */
  hasPushDevice: boolean
  /** Die letzte Änderung wurde nicht gespeichert. */
  failed: boolean
}>()

const emit = defineEmits<{ change: [channel: NotificationChannel, enabled: boolean] }>()

const open = defineModel<boolean>('open', { default: false })

const { isStateKnown, isPushOn } = usePushNotifications()
const pushDescription = computed(() => {
  if (!hasPushDevice) return 'Du hast noch kein Gerät mit Push verbunden'
  return isStateKnown.value && !isPushOn.value ? 'Auf diesem Gerät ist Push aus' : undefined
})

const channels = computed(() => [
  {
    key: 'push' as const,
    label: 'Push',
    icon: 'i-ph-bell',
    description: pushDescription.value,
  },
  {
    key: 'email' as const,
    label: 'E-Mail',
    icon: 'i-ph-envelope-simple',
    description: topic.email.replacesPush ? 'An, solange du kein Gerät mit Push verbunden hast' : undefined,
  },
])
</script>

<template>
  <AppSheet
    v-model:open="open"
    :title="topic.title"
    :description="topic.description"
  >
    <p
      v-if="failed"
      role="alert"
      class="mt-2.5 flex gap-2.5 rounded-sm bg-(--status-negative-bg) px-3 py-2.5 text-sm font-semibold text-(--status-negative)"
    >
      <UIcon
        name="i-ph-warning"
        class="size-5 shrink-0"
      />
      Das wurde nicht gespeichert. Versuche es noch einmal.
    </p>
    <div class="-mx-4 mt-2.5 divide-y divide-accented border-t border-accented">
      <template
        v-for="channel in channels"
        :key="channel.key"
      >
        <AppListRow
          v-if="topic[channel.key].mandatory"
          :icon="channel.icon"
          :title="channel.label"
          :description="channel.description"
          class="min-h-15 gap-3.5"
        >
          <template #trailing>
            <span class="flex shrink-0 items-center gap-1.5 text-[15px] text-muted">
              <UIcon
                name="i-ph-lock-simple"
                class="size-4"
              />
              Immer an
            </span>
          </template>
        </AppListRow>
        <AppSwitchRow
          v-else
          :model-value="topic[channel.key].enabled"
          :icon="channel.icon"
          :label="channel.label"
          :description="channel.description"
          class="min-h-15 gap-3.5 px-4 py-2"
          @update:model-value="emit('change', channel.key, $event)"
        />
      </template>
    </div>
  </AppSheet>
</template>
