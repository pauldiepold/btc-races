import type { NotificationChannel, NotificationType } from '~~/shared/types/notifications'
import { channelStates, deliveringChannels } from '~~/shared/utils/notification/notification-channels'
import { channelChoices } from './preferences'
import type { NotificationRecipient } from './recipients'
import { getNotificationDefinition } from './registry'

export interface DeliveryTask {
  recipient: NotificationRecipient
  channel: NotificationChannel
}

export function buildDeliveryTasks(
  type: NotificationType,
  recipients: NotificationRecipient[],
  prefsByUser: Map<number, Array<{ channel: NotificationChannel, enabled: number }>>,
  subscribedUserIds: Set<number>,
  activeUserIds: Set<number>,
): DeliveryTask[] {
  const { level } = getNotificationDefinition(type)

  return recipients
    // Inaktive Mitglieder erhalten keinerlei Notifications — siehe ADR-0003.
    .filter(({ userId }) => activeUserIds.has(userId))
    .flatMap((recipient) => {
      const hasPushDevice = subscribedUserIds.has(recipient.userId)
      const states = channelStates(level, channelChoices(prefsByUser.get(recipient.userId) ?? []), hasPushDevice)
      return deliveringChannels(states, hasPushDevice).map(channel => ({ recipient, channel }))
    })
}
