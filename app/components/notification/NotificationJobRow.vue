<script setup lang="ts">
import type { NotificationJobListItem } from '~~/shared/types/notifications'
import { timeLabel } from '~~/shared/utils/calendar-day'
import { notificationJobDetails, notificationJobStates, STORED_NOTIFICATION_TYPE_LABELS } from '~~/shared/utils/notification/notification-job-list'

/**
 * Versand in der Liste. Die ganze Zeile ist ein Button, daher nur Fließelemente (`span`).
 * Ändern sich Höhen, `NotificationJobListSkeleton` nachziehen.
 */
defineProps<{
  job: NotificationJobListItem
  /** Trennlinie zur nächsten Zeile */
  divider: boolean
}>()

const STATE_CLASSES = { waiting: 'text-warning', failed: 'text-(--status-negative)' } as const
</script>

<template>
  <button
    type="button"
    aria-haspopup="dialog"
    class="w-full pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary active:bg-accented lg:px-4"
  >
    <span
      class="block py-3.5 text-sm leading-5 text-muted"
      :class="{ 'border-b border-accented': divider }"
    >
      <span class="flex items-baseline gap-3">
        <span class="min-w-0 flex-1 truncate text-[17px] leading-[23px] font-semibold text-default">{{ STORED_NOTIFICATION_TYPE_LABELS[job.type] ?? job.type }}</span>
        <span class="shrink-0 font-display">{{ timeLabel(new Date(job.createdAt)) }}</span>
      </span>
      <span class="mt-0.5 block truncate">{{ notificationJobDetails(job) }}</span>
      <span
        v-for="state in notificationJobStates(job)"
        :key="state.kind"
        class="mt-0.5 block font-semibold"
        :class="STATE_CLASSES[state.kind]"
      >{{ state.text }}</span>
    </span>
  </button>
</template>
