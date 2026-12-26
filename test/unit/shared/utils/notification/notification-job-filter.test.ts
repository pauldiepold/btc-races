import { describe, expect, it } from 'vitest'
import {
  activeNotificationJobFilters,
  emptyNotificationJobFilter,
  NOTIFICATION_JOB_FILTERS,
  notificationJobFilterQuery,
  parseNotificationJobFilter,
  toggleNotificationJobFilter,
} from '~~/shared/utils/notification/notification-job-filter'
import { NOTIFICATION_TOPIC_GROUPS } from '~~/shared/utils/notification/notification-topics'

describe('notification job filter', () => {
  it('sets a value with one tap and removes it with the second', () => {
    const failed = toggleNotificationJobFilter({ ...emptyNotificationJobFilter, type: 'new_competition' }, 'state', 'failed')
    expect(failed).toEqual({ state: 'failed', type: 'new_competition' })
    expect(toggleNotificationJobFilter(failed, 'state', 'waiting').state).toBe('waiting')
    expect(toggleNotificationJobFilter(failed, 'state', 'failed')).toEqual({ state: null, type: 'new_competition' })
  })

  it('names the active filters', () => {
    expect(activeNotificationJobFilters(emptyNotificationJobFilter)).toEqual([])
    expect(activeNotificationJobFilters({ state: 'failed', type: 'daily_ladv_todos' })).toEqual([
      { key: 'state', label: 'Fehlgeschlagen' },
      { key: 'type', label: 'Tägliche LADV-Todos' },
    ])
  })

  it('stands in the address and is read back from it', () => {
    expect(notificationJobFilterQuery(emptyNotificationJobFilter)).toEqual({})
    const filter = { state: 'waiting', type: 'thread_new_comment' } as const
    expect(notificationJobFilterQuery(filter)).toEqual({ stand: 'wartet', art: 'neuer-kommentar' })
    expect(parseNotificationJobFilter({ stand: 'wartet', art: 'neuer-kommentar' })).toEqual(filter)
  })

  it('drops unknown values from the address', () => {
    expect(parseNotificationJobFilter({ stand: 'failed', art: 'toString' })).toEqual(emptyNotificationJobFilter)
  })

  it('offers every type of notification once, retired ones last, each with its own name in the address', () => {
    const { options } = NOTIFICATION_JOB_FILTERS.find(({ key }) => key === 'type')!
    // Die Wochenübersicht hat kein eigenes Thema.
    const active = [...NOTIFICATION_TOPIC_GROUPS.flatMap(({ topics }) => topics.flatMap(topic => topic.types)), 'weekly_overview']
    const values = options.map(({ value }) => value)
    expect(values.slice(0, active.length).sort()).toEqual([...active].sort())
    expect(values.slice(active.length)).toEqual([
      'registration_confirmation', 'new_event', 'reminder_deadline_admin',
      'admin_late_registration', 'athlete_changed_after_ladv', 'athlete_canceled_after_ladv',
    ])
    expect(new Set(options.map(({ name }) => name)).size).toBe(values.length)
  })

  it('still finds old messages of a retired type', () => {
    const filter = { state: null, type: 'registration_confirmation' } as const
    expect(notificationJobFilterQuery(filter)).toEqual({ art: 'anmeldebestaetigung' })
    expect(parseNotificationJobFilter({ art: 'anmeldebestaetigung' })).toEqual(filter)
    expect(activeNotificationJobFilters(filter)).toEqual([{ key: 'type', label: 'Anmeldebestätigung' }])
    // Alte Adressen zu „Neues Event“ gelten weiter.
    expect(parseNotificationJobFilter({ art: 'neues-event' }).type).toBe('new_event')
  })
})
