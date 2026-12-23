import type { NavTab } from '~~/shared/utils/nav'

export interface NavItem {
  tab: NavTab
  label: string
  /** Text in der mobilen Leiste, wenn `label` dort zu lang ist. */
  shortLabel?: string
  to: string
  icon: string
  iconActive: string
}

/** Reihenfolge der mobilen Leiste. Desktop zeigt alle außer „Profil“ (das ist das Benutzermenü). */
export const NAV_ITEMS: NavItem[] = [
  { tab: 'events', label: 'Events', to: '/', icon: 'i-ph-calendar-dots', iconActive: 'i-ph-calendar-dots-fill' },
  { tab: 'beitraege', label: 'Beiträge', to: '/beitraege', icon: 'i-ph-chats-circle', iconActive: 'i-ph-chats-circle-fill' },
  { tab: 'anmeldungen', label: 'Meine Anmeldungen', shortLabel: 'Anmeldungen', to: '/anmeldungen', icon: 'i-ph-calendar-check', iconActive: 'i-ph-calendar-check-fill' },
  { tab: 'profil', label: 'Profil', to: '/profil', icon: 'i-ph-user', iconActive: 'i-ph-user-fill' },
]
