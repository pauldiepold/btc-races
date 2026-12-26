import { sqliteTable, text, integer, unique, index, type AnySQLiteColumn } from 'drizzle-orm/sqlite-core'
import { sql } from 'drizzle-orm'
import type { ClubRole } from '~~/shared/utils/member/permissions'
import type { EventType } from '~~/shared/utils/registration/registration'

// Bookkeeping-Timestamps für mutable Rows. DB-DEFAULT bleibt erhalten (kein
// Schema-Recreate auf D1 nötig), Drizzle pflegt updatedAt zusätzlich via
// $onUpdateFn — Operations setzen es NICHT mehr explizit.
const timestamps = () => ({
  createdAt: integer({ mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer({ mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`)
    .$onUpdateFn(() => new Date()),
})

// Zentrales User-Modell
export const users = sqliteTable('users', {
  id: integer({ mode: 'number' }).primaryKey({ autoIncrement: true }),
  email: text().notNull().unique(),
  firstName: text(),
  lastName: text(),
  /**
   * @deprecated Wird nicht mehr gelesen oder geschrieben, Rollen ergibt `memberAccess`. Die Spalte
   * entfällt in einem Folge-Release (ADR 0006).
   */
  role: text().$type<'member' | 'admin' | 'superuser'>().default('member'),
  /** Von Hand festgelegte Rollen, sie gelten statt der aus `sections`. `null`: Campai entscheidet. */
  rolesOverride: text({ mode: 'json' }).$type<ClubRole[]>(),

  // Campai-Sync-Felder
  campaiId: text().unique(),
  membershipNumber: text(),
  membershipStatus: text().$type<'active' | 'inactive'>().default('inactive'),
  membershipEnterDate: integer({ mode: 'timestamp' }),
  membershipLeaveDate: integer({ mode: 'timestamp' }),
  sections: text({ mode: 'json' }).$type<string[]>(),
  lastSyncedAt: integer({ mode: 'timestamp' }),
  avatarUrl: text(),
  avatarSmall: text(), // base64 JPEG, 64×64
  avatarLarge: text(), // base64 JPEG, 128×128
  avatarUpdatedAt: text(), // ISO-Timestamp, für ETag
  avatarNeedsResync: integer().default(0), // 1 wenn avatarUrl sich seit letztem Cache geändert hat
  hasLadvStartpass: integer().default(0),
  gender: text().$type<'m' | 'w'>(),
  age: integer(),
  birthday: integer({ mode: 'timestamp' }),

  lastLoginAt: integer({ mode: 'timestamp' }),

  createdAt: integer({ mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
})

// Tokens für Magic Links
export const authTokens = sqliteTable('auth_tokens', {
  token: text().primaryKey(),
  userId: integer({ mode: 'number' }).notNull().references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: integer({ mode: 'timestamp' }).notNull(),
})

// Events (alle Typen in einer Tabelle)
export const events = sqliteTable('events', {
  id: integer({ mode: 'number' }).primaryKey({ autoIncrement: true }),
  type: text().notNull().$type<EventType>(),
  name: text().notNull(),
  date: text(), // YYYY-MM-DD (kein Timezone-Overhead, LADV liefert immer Berliner Mitternacht)
  startTime: text(), // HH:MM, optional
  duration: integer(), // Minuten, optional
  endDate: text(), // YYYY-MM-DD, letzter Tag eines mehrtägigen Events; dann ohne startTime und duration
  location: text(),
  description: text(),
  registrationDeadline: text(), // YYYY-MM-DD
  announcementLink: text(),
  cancelledAt: integer({ mode: 'timestamp' }),
  cancelReason: text(), // optionaler Absage-Grund, von Menschen gesetzt: beim Absagen oder nachträglich

  // Wettkampf-Metadaten (competition + ladv)
  raceType: text('race_type').$type<'track' | 'road' | 'trail'>(),
  championshipType: text('championship_type').$type<'none' | 'bbm' | 'ndm' | 'dm'>(),
  isWrc: integer('is_wrc').notNull().default(0),
  priority: text().$type<'A' | 'B' | 'C'>(),

  // LADV-spezifische Felder
  ladvId: integer().unique(),
  ladvData: text({ mode: 'json' }),
  ladvLastSync: integer({ mode: 'timestamp' }),

  createdBy: integer({ mode: 'number' }).references(() => users.id, { onDelete: 'set null' }),
  ...timestamps(),
})

// Anmeldungen zu Events
export const registrations = sqliteTable('registrations', {
  id: integer({ mode: 'number' }).primaryKey({ autoIncrement: true }),
  eventId: integer({ mode: 'number' }).notNull().references(() => events.id, { onDelete: 'cascade' }),
  userId: integer({ mode: 'number' }).notNull().references(() => users.id, { onDelete: 'cascade' }),
  status: text().notNull().$type<'registered' | 'canceled' | 'maybe' | 'yes' | 'no'>(),
  notes: text(),
  wishDisciplines: text({ mode: 'json' }).$type<import('~~/shared/types/db').RegistrationDisciplinePair[]>().notNull().default(sql`'[]'`),
  ladvDisciplines: text({ mode: 'json' }).$type<import('~~/shared/types/db').RegistrationDisciplinePair[] | null>(),
  committedAt: integer({ mode: 'timestamp' }), // „zugesagt am“: letzter Wechsel zur Zusage; null ohne Zusage und bei Zusagen aus der Zeit davor (dann gilt createdAt)

  ...timestamps(),
}, t => [
  unique().on(t.eventId, t.userId),
])

// Threads (Beiträge & Event-Threads — vereinheitlichtes Aggregat, siehe ADR-0002)
export const threads = sqliteTable('threads', {
  id: integer({ mode: 'number' }).primaryKey({ autoIncrement: true }),
  roomSlug: text().notNull().$type<import('~~/shared/types/threads').RoomSlug>(),
  title: text(), // nur Beiträge; bei Event-Threads null (Titel = Event-Name, abgeleitet)
  body: text(), // rohes Markdown; nur Beiträge; bei Event-Threads null
  eventId: integer({ mode: 'number' }).unique().references(() => events.id, { onDelete: 'cascade' }),
  lastActivityAt: integer({ mode: 'timestamp' }).notNull(), // wird noch gepflegt; die Liste leitet die Letzte Aktivität ab
  editedAt: integer({ mode: 'timestamp' }), // Titel oder Body nach dem Anlegen geändert (≠ updatedAt); speist „bearbeitet“
  deletedAt: integer({ mode: 'timestamp' }), // Soft-Delete (nur Beiträge)
  createdBy: integer({ mode: 'number' }).references(() => users.id, { onDelete: 'set null' }),
  ...timestamps(),
}, t => [
  // Raum-Liste und „Alle"-Liste: Filter auf Raum, Sortierung nach letzter Aktivität
  index('threads_room_slug_last_activity_at_idx').on(t.roomSlug, t.lastActivityAt),
  index('threads_last_activity_at_idx').on(t.lastActivityAt),
])

// Explizite Empfänger-Overrides je (User, Thread) — schlanke Override-Tabelle.
// Keine Row = automatisches Verhalten (resolveRecipients in server/threads/recipients.ts).
export const threadOverrides = sqliteTable('thread_overrides', {
  id: integer({ mode: 'number' }).primaryKey({ autoIncrement: true }),
  userId: integer({ mode: 'number' }).notNull().references(() => users.id, { onDelete: 'cascade' }),
  threadId: integer({ mode: 'number' }).notNull().references(() => threads.id, { onDelete: 'cascade' }),
  state: text().notNull().$type<'muted' | 'following'>(),
  createdAt: integer({ mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
}, t => [
  unique().on(t.userId, t.threadId),
  // Empfänger-Auflösung liest alle Overrides eines Threads
  index('thread_overrides_thread_id_idx').on(t.threadId),
])

// Kommentare unter einem Thread (chronologisch, Chat-Style)
export const comments = sqliteTable('comments', {
  id: integer({ mode: 'number' }).primaryKey({ autoIncrement: true }),
  threadId: integer({ mode: 'number' }).notNull().references(() => threads.id, { onDelete: 'cascade' }),
  userId: integer({ mode: 'number' }).references(() => users.id, { onDelete: 'set null' }), // Autor; bleibt als „unbekannt" erhalten
  body: text().notNull(), // rohes Markdown
  replyToId: integer({ mode: 'number' }).references((): AnySQLiteColumn => comments.id, { onDelete: 'set null' }), // zitierter Kommentar; gesetzt = Antwort. `set null` fehlt in der DB: drizzle-kit lässt es bei `ADD COLUMN` weg
  editedAt: integer({ mode: 'timestamp' }), // Body-Edit (≠ updatedAt); speist das „(bearbeitet)"-Label
  pinnedAt: integer({ mode: 'timestamp' }), // angeheftet (Folge-Slice)
  pinnedBy: integer({ mode: 'number' }).references(() => users.id, { onDelete: 'set null' }),
  deletedAt: integer({ mode: 'timestamp' }), // Soft-Delete / Tombstone (Folge-Slice)
  ...timestamps(), // updatedAt = „Row zuletzt berührt" (Sync-Cursor), jede Mutation hebt es
}, t => [
  // Kommentare eines Threads (Liste, Polling-Delta, Zählung, Empfänger) — SQLite indiziert FKs nicht automatisch
  index('comments_thread_id_created_at_idx').on(t.threadId, t.createdAt),
])

// Reaktionen auf Kommentare: je Mitglied und Emoji höchstens eine. Setzen und Entfernen heben
// `comments.updatedAt`, damit die Änderung im Polling-Delta ankommt (ADR 0005).
export const commentReactions = sqliteTable('comment_reactions', {
  id: integer({ mode: 'number' }).primaryKey({ autoIncrement: true }), // zugleich die Reihenfolge der Vergabe
  commentId: integer({ mode: 'number' }).notNull().references(() => comments.id, { onDelete: 'cascade' }),
  userId: integer({ mode: 'number' }).notNull().references(() => users.id, { onDelete: 'cascade' }),
  emoji: text().notNull(), // einheitliche Schreibweise aus `toReactionEmoji`
  createdAt: integer({ mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
}, t => [
  // Deckt auch das Lesen je Kommentar ab.
  unique().on(t.commentId, t.userId, t.emoji),
])

// Notification-Jobs (Queue + Log)
export const notificationJobs = sqliteTable('notification_jobs', {
  id: integer({ mode: 'number' }).primaryKey({ autoIncrement: true }),
  type: text().notNull().$type<import('~~/shared/types/notifications').StoredNotificationType>(),
  status: text().notNull().$type<'pending' | 'processing' | 'done' | 'failed'>().default('pending'),
  payload: text().notNull(), // JSON
  actorUserId: integer({ mode: 'number' }).references(() => users.id, { onDelete: 'set null' }),
  attempts: integer().notNull().default(0),
  error: text(),
  createdAt: integer({ mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
  processedAt: integer({ mode: 'timestamp' }),
}, t => [
  index('notification_jobs_status_idx').on(t.status),
])

// Notification-Zustellungen (pro Empfänger + Kanal). Fortschritt eines Jobs wird
// hier pro Zeile gehalten: `pending` → `sent` | `failed` | `skipped` (siehe process.ts).
export const notificationDeliveries = sqliteTable('notification_deliveries', {
  id: integer({ mode: 'number' }).primaryKey({ autoIncrement: true }),
  jobId: integer({ mode: 'number' }).notNull().references(() => notificationJobs.id, { onDelete: 'cascade' }),
  channel: text().notNull().$type<import('~~/shared/types/notifications').NotificationChannel>(),
  recipientId: integer({ mode: 'number' }).notNull().references(() => users.id, { onDelete: 'cascade' }),
  status: text().notNull().$type<import('~~/shared/types/notifications').NotificationDeliveryStatus>(),
  error: text(),
  attempts: integer().notNull().default(0),
  lastAttemptAt: integer({ mode: 'timestamp' }),
  sentAt: integer({ mode: 'timestamp' }),
}, t => [
  index('notification_deliveries_status_idx').on(t.status),
  index('notification_deliveries_job_id_idx').on(t.jobId),
])

// Notification-Preferences (User-Overrides, Defaults im Code)
export const notificationPreferences = sqliteTable('notification_preferences', {
  id: integer({ mode: 'number' }).primaryKey({ autoIncrement: true }),
  userId: integer({ mode: 'number' }).notNull().references(() => users.id, { onDelete: 'cascade' }),
  notificationType: text().notNull().$type<import('~~/shared/types/notifications').StoredNotificationType>(),
  channel: text().notNull().$type<import('~~/shared/types/notifications').NotificationChannel>(),
  enabled: integer().notNull(),
}, t => [
  unique().on(t.userId, t.notificationType, t.channel),
])

// Web-Push-Subscriptions
export const pushSubscriptions = sqliteTable('push_subscriptions', {
  id: integer({ mode: 'number' }).primaryKey({ autoIncrement: true }),
  userId: integer({ mode: 'number' }).notNull().references(() => users.id, { onDelete: 'cascade' }),
  endpoint: text().notNull(),
  keysAuth: text().notNull(),
  keysP256dh: text().notNull(),
  deviceHint: text().$type<'iOS' | 'Android' | 'Desktop'>(),
  createdAt: integer({ mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
}, t => [
  unique().on(t.userId, t.endpoint),
])

// Kalender-Abo: höchstens eine Zeile je Mitglied, angelegt beim ersten Öffnen der Seite.
// Die Voreinstellungen stehen in `shared/utils/calendar/calendar-settings.ts`.
export const calendarSubscriptions = sqliteTable('calendar_subscriptions', {
  userId: integer({ mode: 'number' }).primaryKey().references(() => users.id, { onDelete: 'cascade' }),
  token: text().notNull().unique(), // im Klartext, weil die Seite den Link wieder braucht
  competition: text().notNull().$type<import('~~/shared/utils/calendar/calendar-settings').CalendarLevel>(),
  training: text().notNull().$type<import('~~/shared/utils/calendar/calendar-settings').CalendarLevel>(),
  social: text().notNull().$type<import('~~/shared/utils/calendar/calendar-settings').CalendarLevel>(),
  blocksTime: integer({ mode: 'boolean' }).notNull().default(true), // Zusagen als „beschäftigt“, sonst alles „frei“
  ...timestamps(),
})

// Feste Orte (GLOSSARY.md), gepflegt von Admins. Bewusst keine Relation zu `events`: Der Ort eines Events
// bleibt Text und gehört über den Namen dazu. So passen auch getippte und ältere Events, und einmalige
// Orte brauchen keinen Eintrag. Zugriff nur über `server/locations/`.
export const fixedLocations = sqliteTable('fixed_locations', {
  id: integer({ mode: 'number' }).primaryKey({ autoIncrement: true }),
  name: text().notNull(),
  nameKey: text().notNull().unique(), // `locationKey(name)`; `lower()` in SQLite lässt „Ö“ stehen
  address: text(),
  mapsUrl: text(),
  ...timestamps(),
})
