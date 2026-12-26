import { createClient } from '@libsql/client'
import { drizzle } from 'drizzle-orm/libsql'
import { migrate } from 'drizzle-orm/libsql/migrator'
import * as schema from '../../server/db/schema.ts'
import type { RegistrationDisciplinePair } from '../../shared/types/db.ts'
import type { LadvAusschreibung } from '../../shared/types/ladv.ts'
import { DATABASE_URL } from './env.ts'

/**
 * Erfundene Testdaten: keine echten Personen, Adressen nur unter `example.invalid`. Alle Zeiten sind
 * relativ zu jetzt. Die Ids stehen fest, damit Skripte Personen und Events beim Namen nennen können.
 */

/** Eine Person je Rolle, dazu weitere Mitglieder. */
export const PEOPLE = {
  // Superuser wird man nur über die Adresse in `server/members/roles.ts`. Mails gehen hier nur ins Log.
  superuser: { id: 1, email: 'paul@diepold.de', firstName: 'Sam', lastName: 'Super' },
  admin: { id: 2, email: 'admin@example.invalid', firstName: 'Alex', lastName: 'Admin' },
  member: { id: 3, email: 'member@example.invalid', firstName: 'Mika', lastName: 'Mitglied' },
  inactive: { id: 4, email: 'inactive@example.invalid', firstName: 'Ina', lastName: 'Inaktiv' },
  bea: { id: 5, email: 'bea@example.invalid', firstName: 'Bea', lastName: 'Berger' },
  cem: { id: 6, email: 'cem@example.invalid', firstName: 'Cem', lastName: 'Çelik' },
  dana: { id: 7, email: 'dana@example.invalid', firstName: 'Dana', lastName: 'Dorn' },
  emil: { id: 8, email: 'emil@example.invalid', firstName: 'Emil', lastName: 'Engel' },
  fatma: { id: 9, email: 'fatma@example.invalid', firstName: 'Fatma', lastName: 'Friedrich' },
  hanna: { id: 10, email: 'hanna@example.invalid', firstName: 'Hanna-Sophie', lastName: 'Hohenstein-Langenfeld' },
} as const
export type Person = keyof typeof PEOPLE

export const EVENTS = {
  /** LADV-Wettkampf mit offener Meldefrist, Anmeldungen und einem vollen Chat */
  ladv: { id: 1, name: 'Testmeeting im Phantasiestadion' },
  /** LADV-Wettkampf ohne Anmeldungen */
  ladvEmpty: { id: 2, name: 'Abendsportfest Musterstadt' },
  competition: { id: 3, name: 'Vereinsinterner Meilenlauf' },
  /** Training mit leerem Chat */
  training: { id: 4, name: 'Dienstagstraining' },
  social: { id: 5, name: 'Weihnachtsfeier mit langem Namen und Glühwein am Tempelhofer Feld' },
  canceled: { id: 6, name: 'Abgesagtes Grillen' },
  past: { id: 7, name: 'Herbstlauf' },
} as const
export type EventKey = keyof typeof EVENTS

export const POSTS = {
  announcement: { id: 101, title: 'Neue Trainingszeiten ab Januar' },
  team: { id: 102, title: 'Wer fährt mit ins Trainingslager?' },
} as const

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE

export function openDatabase() {
  // Server und Tests schreiben gleichzeitig: warten statt mit SQLITE_BUSY abbrechen.
  const client = createClient({ url: DATABASE_URL, timeout: 5000 })
  return { client, db: drizzle(client, { schema, casing: 'snake_case' }) }
}

/** Legt die Test-Datenbank des Ports an, mit allen Migrationen und Testdaten. */
async function createDatabase(migrationsFolder: string) {
  const { client, db } = openDatabase()
  await client.execute('PRAGMA journal_mode = WAL')
  await migrate(db, { migrationsFolder })
  await fill(db)
  client.close()
}

function ladvData(ladvId: number, name: string, date: string, deadline: string): LadvAusschreibung {
  const competitions = ['L800', 'L1K5', 'L5K0'].flatMap(discipline => ['M', 'W', 'MJU20', 'WJU20'].map(ageClass => ({
    disziplin: discipline, disziplinNew: discipline, klasse: ageClass, klasseNew: ageClass,
  })))
  return {
    id: ladvId,
    name,
    sportstaette: 'Phantasiestadion',
    meldAdresse: null,
    meldEmail: 'meldung@example.invalid',
    veranstalter: 'SV Musterstadt',
    ausrichter: 'SV Musterstadt',
    beschreibung: '',
    datum: Date.parse(date),
    datumText: date,
    meldDatum: Date.parse(deadline),
    meldDatumText: deadline,
    abgesagt: false,
    url: `https://example.invalid/ausschreibung/${ladvId}`,
    tags: 'aktive',
    kategorien: ['aktive'],
    ort: { id: 1, name: 'Musterstadt', lv: 'BE', land: 'DEU', lng: 13.4, lat: 52.5 },
    veranstaltungen: [],
    lvs: 'BE',
    landesverband: ['BE'],
    links: [{ name: 'Live-Ergebnisse', url: 'https://example.invalid/ergebnisse' }],
    attachements: [{ name: 'Zeitplan', extension: '.pdf', url: 'https://example.invalid/zeitplan.pdf' }],
    wettbewerbe: competitions,
  }
}

async function fill(db: ReturnType<typeof openDatabase>['db']) {
  const now = Date.now()
  const ago = (ms: number) => new Date(now - ms)
  const day = (offset: number) => new Date(now + offset * DAY).toLocaleDateString('en-CA', { timeZone: 'Europe/Berlin' })
  const id = (person: Person) => PEOPLE[person].id

  // ─── Mitglieder ─────────────────────────────────────────────────────────────
  await db.insert(schema.users).values(Object.values(PEOPLE).map((person, index): typeof schema.users.$inferInsert => ({
    ...person,
    rolesOverride: person.id === id('admin') ? ['coach', 'board'] : null,
    membershipStatus: person.id === id('inactive') ? 'inactive' : 'active',
    membershipLeaveDate: person.id === id('inactive') ? ago(90 * DAY) : null,
    sections: index % 3 ? ['Laufen'] : ['Triathlon'],
    gender: index % 2 ? 'm' : 'w',
    birthday: new Date('1992-04-12'),
    age: 34,
    hasLadvStartpass: person.id === id('hanna') ? 0 : 1,
    lastLoginAt: index % 4 ? ago(index * DAY) : null,
  })))

  // ─── Events ─────────────────────────────────────────────────────────────────
  const event = (key: EventKey, type: typeof schema.events.$inferInsert['type'], offset: number) => ({
    ...EVENTS[key], type, date: day(offset), location: 'Musterstadt', createdBy: id('admin'), createdAt: ago(60 * DAY),
  })
  await db.insert(schema.events).values([
    {
      ...event('ladv', 'ladv', 30), registrationDeadline: day(10), startTime: '10:00', raceType: 'track',
      championshipType: 'bbm', priority: 'A', ladvId: 900001, ladvLastSync: ago(60 * MINUTE),
      announcementLink: 'https://example.invalid/ausschreibung',
      ladvData: ladvData(900001, EVENTS.ladv.name, day(30), day(10)),
    },
    {
      ...event('ladvEmpty', 'ladv', 20), registrationDeadline: day(12), raceType: 'track',
      ladvId: 900002, ladvLastSync: ago(60 * MINUTE), ladvData: ladvData(900002, EVENTS.ladvEmpty.name, day(20), day(12)),
    },
    { ...event('competition', 'competition', 14), registrationDeadline: day(7), startTime: '18:30', duration: 90, raceType: 'track', description: 'Eine Meile auf der Bahn, danach Kuchen.' },
    { ...event('training', 'training', 3), startTime: '19:00', duration: 90 },
    { ...event('social', 'social', 5), startTime: '19:30' },
    { ...event('canceled', 'social', 12), cancelledAt: ago(60 * MINUTE), cancelReason: 'Regen' },
    { ...event('past', 'competition', -40), raceType: 'road' },
  ])

  // ─── Anmeldungen, bei LADV mit allen drei Arten von Todos ───────────────────
  const disciplines = (...names: string[]): RegistrationDisciplinePair[] => names.map(discipline => ({ discipline, ageClass: 'W' }))
  const registration = (key: EventKey, person: Person, status: typeof schema.registrations.$inferInsert['status'], daysAgo: number) => ({
    eventId: EVENTS[key].id, userId: id(person), status, createdAt: ago(daysAgo * DAY),
  })
  await db.insert(schema.registrations).values([
    { ...registration('ladv', 'member', 'registered', 6), wishDisciplines: disciplines('L800'), notes: 'Suche Mitfahrgelegenheit' },
    { ...registration('ladv', 'bea', 'registered', 5), wishDisciplines: disciplines('L800', 'L1K5'), ladvDisciplines: disciplines('L800', 'L1K5') },
    { ...registration('ladv', 'cem', 'registered', 5), wishDisciplines: disciplines('L5K0'), ladvDisciplines: disciplines('L1K5') },
    { ...registration('ladv', 'dana', 'canceled', 4), wishDisciplines: disciplines('L800'), ladvDisciplines: disciplines('L800') },
    { ...registration('ladv', 'emil', 'registered', 1), wishDisciplines: disciplines('L1K5') },
    registration('competition', 'member', 'registered', 3),
    registration('competition', 'fatma', 'maybe', 2),
    registration('training', 'member', 'yes', 2),
    registration('training', 'superuser', 'maybe', 1),
    registration('social', 'bea', 'yes', 4),
    registration('social', 'cem', 'maybe', 4),
    registration('social', 'dana', 'yes', 3),
    registration('social', 'emil', 'no', 3),
    registration('social', 'fatma', 'yes', 2),
    registration('social', 'hanna', 'yes', 1),
    registration('past', 'member', 'registered', 50),
  ])

  // ─── Beiträge und Kommentare ────────────────────────────────────────────────
  const chat = { id: 1, eventId: EVENTS.ladv.id }
  await db.insert(schema.threads).values([
    { ...chat, roomSlug: 'races', createdBy: id('admin'), createdAt: ago(60 * DAY), lastActivityAt: ago(5 * MINUTE) },
    {
      ...POSTS.announcement, roomSlug: 'announcements', createdBy: id('admin'), createdAt: ago(8 * DAY), lastActivityAt: ago(8 * DAY),
      body: 'Ab Januar trainieren wir **dienstags** und **donnerstags** um 19 Uhr.\n\n- Einlaufen ab 18:45\n- Treffpunkt an der Laufbahn',
    },
    {
      ...POSTS.team, roomSlug: 'team', createdBy: id('member'), createdAt: ago(4 * DAY), lastActivityAt: ago(2 * DAY),
      body: 'Im März geht es für eine Woche an die See. Wer hat Lust?',
    },
  ])
  const comment = (threadId: number, person: Person, at: number, body: string) => ({ threadId, userId: id(person), createdAt: ago(at), updatedAt: ago(at), body })
  await db.insert(schema.comments).values([
    { ...comment(chat.id, 'admin', 6 * DAY, 'Treffpunkt ist um **9 Uhr** am Haupteingang. Bitte bringt eure Startpässe mit.'), pinnedAt: ago(6 * DAY), pinnedBy: id('admin') },
    comment(chat.id, 'bea', 5 * DAY, 'Super, ich bin dabei!'),
    comment(chat.id, 'bea', 5 * DAY - 2 * MINUTE, 'Kann jemand Spikes mitbringen?'),
    { ...comment(chat.id, 'cem', 5 * DAY - 30 * MINUTE, 'Hat sich erledigt.'), deletedAt: ago(4 * DAY) },
    { ...comment(chat.id, 'member', 3 * DAY, 'Ich habe noch zwei Plätze im Auto frei, Abfahrt um 8 Uhr.'), editedAt: ago(3 * DAY - 5 * MINUTE) },
    comment(chat.id, 'hanna', 3 * DAY - 10 * MINUTE, 'Ich schaue zu und feuere euch an. Weiß schon jemand, wann die einzelnen Läufe starten? Im Zeitplan (https://example.invalid/zeitplan) steht nur der Beginn, und ich komme mit der Bahn aus einer anderen Stadt.'),
    comment(chat.id, 'superuser', 2 * DAY, '800 m um 11 Uhr, 1.500 m gegen 13 Uhr, 5.000 m zum Schluss.'),
    comment(chat.id, 'fatma', 40 * MINUTE, '👏'),
    comment(chat.id, 'emil', 20 * MINUTE, 'Bin jetzt auch angemeldet.'),
    comment(chat.id, 'member', 5 * MINUTE, 'Sehr gut, dann ist das Auto voll.'),
    comment(POSTS.team.id, 'dana', 2 * DAY, 'Ich komme gern mit.'),
  ])

  // ─── Versand mit Erfolg, Fehler und Wartendem ───────────────────────────────
  // Nummer 1 ist von einer Art, die es nicht mehr gibt.
  const payload = (key: EventKey) => JSON.stringify({ eventId: EVENTS[key].id, eventName: EVENTS[key].name, eventLink: 'https://example.invalid' })
  await db.insert(schema.notificationJobs).values([
    { id: 1, type: 'registration_confirmation', status: 'done', payload: payload('ladv'), attempts: 1, createdAt: ago(2 * DAY), processedAt: ago(2 * DAY) },
    { id: 2, type: 'new_competition', status: 'done', payload: payload('competition'), attempts: 1, createdAt: ago(DAY), processedAt: ago(DAY) },
    { id: 3, type: 'ladv_registered', status: 'pending', payload: payload('ladv'), createdAt: ago(10 * MINUTE) },
  ])
  const delivery = (jobId: number, person: Person) => ({ jobId, channel: 'email' as const, recipientId: id(person), attempts: 1, lastAttemptAt: ago(DAY) })
  await db.insert(schema.notificationDeliveries).values([
    { ...delivery(1, 'member'), status: 'sent', sentAt: ago(2 * DAY) },
    { ...delivery(2, 'member'), channel: 'push', status: 'sent', sentAt: ago(DAY) },
    { ...delivery(2, 'bea'), channel: 'push', status: 'failed', attempts: 3, error: 'Testfehler: Too Many Requests' },
  ])
}

// `server.ts` startet diese Datei als Programm, mit dem Ordner der Migrationen.
if (import.meta.main) await createDatabase(process.argv[2]!)
