import type { MemberAdminOverviewItem } from '~~/shared/types/members'

/**
 * Alle Mitglieder für die Verwaltung, auch inaktive, im Speicher gehalten wie die Eventlisten.
 * Nur mit `members.view`. `today` ist der Bezug für „Login gestern“. Vor dem Rendern auf `loaded` warten.
 */
export function useMemberList() {
  const { data: members, ...list } = useCachedList<MemberAdminOverviewItem[]>({
    key: 'member-list',
    url: '/api/admin/members/overview',
    staleTitle: 'Mitglieder konnten nicht aktualisiert werden',
  })
  return { ...list, members, today: useToday() }
}
