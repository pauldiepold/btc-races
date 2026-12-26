import { resolve } from 'node:path'
import { createClient } from '@libsql/client'
import { drizzle } from 'drizzle-orm/libsql'
import { migrate } from 'drizzle-orm/libsql/migrator'
import * as schema from '~~/server/db/schema'

const MIGRATIONS_FOLDER = resolve(process.cwd(), 'server/db/migrations/sqlite')

/** D1 erlaubt höchstens 100 gebundene Parameter je Abfrage; libsql kennt dieses Limit nicht. */
export const D1_MAX_PARAMS = 100

export type RecordedQuery = { sql: string, params: unknown[] }

export type TestDb = {
  /** Gleiche Form wie `db` aus `hub:db`, samt `$client`. */
  db: ReturnType<typeof drizzle<typeof schema>>
  schema: typeof schema
  /** Alle Abfragen seit dem Anlegen der DB, mit sämtlichen gebundenen Parametern. */
  queries: RecordedQuery[]
  cleanup: () => Promise<void>
}

export async function createTestDb(): Promise<TestDb> {
  const client = createClient({ url: ':memory:' })
  const queries: RecordedQuery[] = []
  const db = drizzle(client, {
    schema,
    casing: 'snake_case',
    logger: { logQuery: (sql, params) => void queries.push({ sql, params }) },
  })
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER })
  return {
    db,
    schema,
    queries,
    cleanup: async () => {
      client.close()
    },
  }
}
