import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { connectDevice, disconnectDevice, type AppDb } from '~~/server/push/subscriptions'
import { createTestDb, type TestDb } from '../../../helpers/test-db'

let testDb: TestDb
let db: AppDb

beforeEach(async () => {
  testDb = await createTestDb()
  db = testDb.db
})

afterEach(async () => {
  await testDb.cleanup()
})

async function seedUser(): Promise<number> {
  const [user] = await testDb.db.insert(testDb.schema.users).values({
    email: `user-${Math.random()}@example.com`,
    membershipStatus: 'active',
  }).returning()
  return user!.id
}

function device(name: string, keys = 'first') {
  return {
    endpoint: `https://push.example.com/${name}`,
    keys: { auth: `auth-${keys}`, p256dh: `p256dh-${keys}` },
    deviceHint: 'Android' as const,
  }
}

/** Was in der Tabelle steht, als „Mitglied Gerät Schlüssel“. */
async function connections() {
  const rows = await testDb.db.select().from(testDb.schema.pushSubscriptions)
  return rows
    .map(row => `${row.userId} ${row.endpoint.split('/').at(-1)} ${row.keysAuth} ${row.keysP256dh}`)
    .sort()
}

describe('connectDevice', () => {
  it('connects a new device to the member', async () => {
    const anna = await seedUser()

    await connectDevice(db, anna, device('phone'))

    expect(await connections()).toEqual([`${anna} phone auth-first p256dh-first`])
  })

  it('keeps one entry with the latest keys when the same device connects again', async () => {
    const anna = await seedUser()
    await connectDevice(db, anna, device('phone'))

    await connectDevice(db, anna, device('phone', 'second'))

    expect(await connections()).toEqual([`${anna} phone auth-second p256dh-second`])
  })

  it('takes the device over from another member', async () => {
    const anna = await seedUser()
    const ben = await seedUser()
    await connectDevice(db, anna, device('shared'))

    await connectDevice(db, ben, device('shared', 'second'))

    expect(await connections()).toEqual([`${ben} shared auth-second p256dh-second`])
  })

  it('leaves other devices of both members alone', async () => {
    const anna = await seedUser()
    const ben = await seedUser()
    await connectDevice(db, anna, device('anna-laptop'))
    await connectDevice(db, ben, device('ben-laptop'))
    await connectDevice(db, anna, device('shared'))

    await connectDevice(db, ben, device('shared'))

    expect(await connections()).toEqual([
      `${anna} anna-laptop auth-first p256dh-first`,
      `${ben} ben-laptop auth-first p256dh-first`,
      `${ben} shared auth-first p256dh-first`,
    ])
  })
})

describe('disconnectDevice', () => {
  it('removes only the own entry for the device', async () => {
    const anna = await seedUser()
    const ben = await seedUser()
    await connectDevice(db, anna, device('anna-laptop'))
    await connectDevice(db, ben, device('shared'))

    // Anna hat das Gerät nicht (mehr): Bens Verbindung bleibt.
    await disconnectDevice(db, anna, device('shared').endpoint)
    await disconnectDevice(db, anna, device('anna-laptop').endpoint)

    expect(await connections()).toEqual([`${ben} shared auth-first p256dh-first`])
  })
})
