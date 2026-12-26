import type { NotificationChannel, NotificationType } from '~~/shared/types/notifications'
import { channelStates, deliveringChannels } from '~~/shared/utils/notification/notification-channels'
import { channelChoices, type StoredChoice } from './preferences'
import type { NotificationRecipient } from './recipients'
import { channelRules } from './registry'

export interface DeliveryTask {
  recipient: NotificationRecipient
  channel: NotificationChannel
}

export function buildDeliveryTasks(
  type: NotificationType,
  recipients: NotificationRecipient[],
  prefsByUser: Map<number, StoredChoice[]>,
  subscribedUserIds: Set<number>,
  activeUserIds: Set<number>,
): DeliveryTask[] {
  const rules = channelRules(type)

  return recipients
    // Inaktive Mitglieder erhalten keinerlei Notifications — siehe ADR-0003.
    .filter(({ userId }) => activeUserIds.has(userId))
    .flatMap((recipient) => {
      const hasPushDevice = subscribedUserIds.has(recipient.userId)
      const states = channelStates(rules, channelChoices(type, prefsByUser.get(recipient.userId) ?? []), hasPushDevice)
      return deliveringChannels(states, hasPushDevice).map(channel => ({ recipient, channel }))
    })
}
