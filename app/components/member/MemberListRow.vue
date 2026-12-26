<script setup lang="ts">
import { roleLabel } from '~~/shared/utils/member/permissions'
import type { MemberAdminOverviewItem } from '~~/shared/types/members'
import { memberName, memberPushLabel, memberRowDetails, type MemberRowDetail } from '~~/shared/utils/member/member-list'

/**
 * Mitglied in der Liste der Verwaltung. Die ganze Zeile ist ein Button, daher nur Fließelemente
 * (`span`). Ändern sich Höhen, `MemberListSkeleton` nachziehen.
 */
const props = defineProps<{
  member: MemberAdminOverviewItem
  /** Aus `useToday`, für „Login gestern“ */
  today: Date
  /** Trennlinie zur nächsten Zeile, sie beginnt am Text. */
  divider: boolean
}>()

const details = computed(() => memberRowDetails(props.member, props.today))

const DETAIL_CLASSES: Record<MemberRowDetail['kind'], string> = {
  role: 'font-semibold text-(--accent-text)',
  inactive: 'font-semibold text-default',
  warning: 'font-semibold text-warning',
  normal: '',
}
</script>

<template>
  <button
    type="button"
    aria-haspopup="dialog"
    class="flex w-full items-center gap-3.5 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] text-left text-default transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary active:bg-accented lg:px-4"
  >
    <RegistrationAvatar
      :person="member"
      class="size-10 text-sm"
      :class="{ 'ring-2 ring-primary': roleLabel(member) }"
    />
    <span
      class="flex min-w-0 flex-1 items-center gap-3 py-3.5"
      :class="{ 'border-b border-accented': divider }"
    >
      <span class="min-w-0 flex-1">
        <span class="block truncate text-[17px] leading-[23px] font-semibold">{{ memberName(member) }}</span>
        <span class="block truncate text-sm leading-5 text-muted">
          <template
            v-for="(detail, i) in details"
            :key="detail.text"
          >{{ i ? ' · ' : '' }}<span :class="DETAIL_CLASSES[detail.kind]">{{ detail.text }}</span></template>
        </span>
      </span>
      <span
        v-if="member.pushDeviceCount"
        role="img"
        :aria-label="memberPushLabel(member.pushDeviceCount)"
        class="flex shrink-0 items-center gap-1 font-display text-sm font-medium text-muted"
      >
        <UIcon
          name="i-ph-bell-fill"
          class="size-[17px]"
        />
        <template v-if="member.pushDeviceCount > 1">{{ member.pushDeviceCount }}</template>
      </span>
    </span>
  </button>
</template>
