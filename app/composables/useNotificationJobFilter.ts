import type { ShallowRef } from 'vue'
import {
  emptyNotificationJobFilter,
  notificationJobFilterQuery,
  parseNotificationJobFilter,
  type NotificationJobFilter,
} from '~~/shared/utils/notification/notification-job-filter'

/** Filter der Seite „Versand“, siehe `useListFilter`. */
export function useNotificationJobFilter(list: Readonly<ShallowRef<{ $el: HTMLElement } | null>>) {
  return useListFilter<NotificationJobFilter>(list, {
    empty: emptyNotificationJobFilter,
    parse: parseNotificationJobFilter,
    toQuery: notificationJobFilterQuery,
  })
}
