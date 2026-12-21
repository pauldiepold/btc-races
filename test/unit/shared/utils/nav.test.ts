import { describe, expect, it } from 'vitest'
import { activeNavTab } from '~~/shared/utils/nav'

describe('activeNavTab', () => {
  it.each([
    ['/', 'events'],
    ['/42', 'events'],
    ['/events/neu', 'events'],
    ['/events/ladv-importieren', 'events'],
    ['/events/42/bearbeiten', 'events'],
    ['/beitraege', 'beitraege'],
    ['/beitraege/7', 'beitraege'],
    ['/anmeldungen', 'anmeldungen'],
    ['/profil', 'profil'],
    ['/profil/benachrichtigungen', 'profil'],
    ['/admin', 'profil'],
    ['/admin/sync', 'profil'],
    ['/superuser', 'profil'],
    ['/superuser/members', 'profil'],
    ['/installieren', 'profil'],
  ])('%s → %s', (path, tab) => {
    expect(activeNavTab(path)).toBe(tab)
  })

  it.each(['/login', '/link-gesendet', '/anmeldung-bestaetigt', '/unbekannt'])('%s → kein Tab', (path) => {
    expect(activeNavTab(path)).toBeNull()
  })

  it('ignoriert Trailing Slash, Query und Hash', () => {
    expect(activeNavTab('/beitraege/?x=1#a')).toBe('beitraege')
    expect(activeNavTab('/profil/')).toBe('profil')
  })

  it('verwechselt Präfixe nicht', () => {
    expect(activeNavTab('/beitraegefoo')).toBeNull()
    expect(activeNavTab('/anmeldungen-bestaetigt')).toBeNull()
  })
})
