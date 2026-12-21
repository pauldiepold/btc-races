import type { NavTab } from '~~/shared/utils/nav'

export interface NavItem {
  tab: NavTab
  label: string
  to: string
  icon: string
  iconActive: string
}

/** Reihenfolge der mobilen Leiste. Desktop zeigt alle außer „Profil“ (das ist das Benutzermenü). */
export const NAV_ITEMS: NavItem[] = [
  { tab: 'events', label: 'Events', to: '/', icon: 'i-ph-calendar-blank', iconActive: 'i-ph-calendar-blank-fill' },
  { tab: 'beitraege', label: 'Beiträge', to: '/beitraege', icon: 'i-ph-chats-circle', iconActive: 'i-ph-chats-circle-fill' },
  { tab: 'anmeldungen', label: 'Meine Anmeldungen', to: '/anmeldungen', icon: 'i-ph-calendar-check', iconActive: 'i-ph-calendar-check-fill' },
  { tab: 'profil', label: 'Profil', to: '/profil', icon: 'i-ph-user-circle', iconActive: 'i-ph-user-circle-fill' },
]
