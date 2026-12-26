import type { TestDb } from './test-db'

/** Ohne `role`: Die Spalte ist tot, eine Rolle steht in `rolesOverride`. */
export type UserValues = Partial<Omit<TestDb['schema']['users']['$inferInsert'], 'role'>>

let emailCounter = 0

/** Legt ein aktives Mitglied ohne Rolle an und gibt die ID zurück. `values` überschreibt beliebige Spalten. */
export async function seedUser(testDb: TestDb, values: UserValues = {}): Promise<number> {
  const [user] = await testDb.db.insert(testDb.schema.users)
    .values({ email: `seed-${++emailCounter}@example.invalid`, membershipStatus: 'active', ...values })
    .returning()
  return user!.id
}
