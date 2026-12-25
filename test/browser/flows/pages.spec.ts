import { EVENTS, eventPath, expect, POSTS, test, visit, type Visitor } from '../harness.ts'

/** Seite und ihre Überschrift. Jede Rolle prüft nur, was die davor nicht schon zeigt. */
const PAGES: Partial<Record<Visitor, [path: string, heading: string | RegExp][]>> = {
  guest: [
    ['/', 'Berlin Track Club'],
    ['/events/vergangen', 'Vergangene Events'],
    [eventPath('ladv'), EVENTS.ladv.name],
    ['/login', 'Einloggen'],
    ['/installieren', /App/],
  ],
  member: [
    ['/', 'Events'],
    [eventPath('ladv'), EVENTS.ladv.name],
    [eventPath('social'), EVENTS.social.name],
    [`${eventPath('ladv')}/kommentare`, /^Kommentare/],
    ['/beitraege', 'Beiträge'],
    [`/beitraege/${POSTS.announcement.id}`, POSTS.announcement.title],
    ['/beitraege/neu', 'Neuer Beitrag'],
    ['/anmeldungen', 'Meine Anmeldungen'],
    ['/profil', 'Profil'],
    ['/profil/benachrichtigungen', 'Benachrichtigungen'],
    ['/profil/kalender', 'Kalender-Abo'],
  ],
  admin: [
    [eventPath('ladv'), EVENTS.ladv.name],
    [`/events/${eventPath('competition').slice(1)}/bearbeiten`, 'Wettkampf bearbeiten'],
    ['/events/neu', 'Neues Training'],
    ['/events/ladv-importieren', 'Wettkampf aus LADV'],
    ['/admin/ladv-todos', 'LADV-Todos'],
    ['/admin/orte', 'Orte'],
    ['/admin/system', 'System'],
  ],
  superuser: [
    ['/admin/mitglieder', 'Mitglieder'],
    ['/admin/versand', 'Versand'],
    ['/admin/system', 'System'],
  ],
}

for (const [visitor, pages] of Object.entries(PAGES) as [Visitor, typeof PAGES[Visitor] & object][]) {
  // Konsolen- und Hydrations-Fehler meldet das Harness am Ende jedes Tests.
  test(`Die wichtigsten Seiten laden ohne Fehler: ${visitor}`, async ({ openAs }) => {
    const page = await openAs(visitor)
    for (const [path, heading] of pages) {
      await test.step(path, async () => {
        const response = await visit(page, path)
        expect(response?.status()).toBe(200)
        await expect(page).toHaveURL(path)
        await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
        // Was erst nach dem Hydrieren lädt, kann auch noch scheitern.
        await page.waitForLoadState('networkidle')
      })
    }
  })
}
