import { describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { users } from '~~/server/db/schema'
import { memberAccess, setMemberRoles } from '~~/server/members/roles'
import { runSyncMembers, type ActiveMemberSource } from '~~/server/utils/sync-members'
import { createTestDb } from '../../../helpers/test-db'

const member = { email: 'kim@example.com', sections: ['Lauf'], rolesOverride: null }

describe('memberAccess', () => {
  it.each([
    [['Coaches', 'Lauf'], ['coach']],
    [['Vorstand 26/27'], ['board']],
    [['Vorstand 26/27', 'Coaches'], ['coach', 'board']],
    [['App-Admin', 'Vorstand', 'Lauf'], []],
    [null, []],
  ])('reads the roles of %j from Campai', (sections, roles) => {
    expect(memberAccess({ ...member, sections })).toEqual({ roles, isSuperuser: false })
  })

  it('prefers roles set by hand, also none at all', () => {
    expect(memberAccess({ ...member, sections: ['Coaches'], rolesOverride: ['board'] }).roles).toEqual(['board'])
    expect(memberAccess({ ...member, sections: ['Coaches'], rolesOverride: [] }).roles).toEqual([])
  })

  it('recognizes the superuser by email, whatever roles are set', () => {
    expect(memberAccess({ ...member, email: 'paul@diepold.de', rolesOverride: [] })).toEqual({ roles: [], isSuperuser: true })
  })
})

describe('setMemberRoles', () => {
  async function seed(sections: string[]) {
    const { db } = await createTestDb()
    const [row] = await db.insert(users)
      .values({ email: 'kim@example.com', campaiId: 'c1', membershipStatus: 'active', sections })
      .returning({ id: users.id })
    const access = async () => memberAccess((await db.query.users.findFirst({ where: eq(users.id, row!.id) }))!)
    return { db, id: row!.id, access }
  }

  const campai = (sections: string[]) => ({
    getActiveMembers: async () => [{
      _id: 'c1',
      communication: { email: 'kim@example.com' },
      personal: { email: 'kim@example.com', avatar: { path: null } },
      membership: { sections },
    }],
  }) as unknown as ActiveMemberSource

  it('keeps roles set by hand through a Campai sync', async () => {
    const { db, id, access } = await seed(['Coaches'])
    await setMemberRoles(db, id, [])
    await runSyncMembers(db, campai(['Coaches', 'Vorstand 26/27']))
    expect((await access()).roles).toEqual([])
  })

  it('returns to the latest roles from Campai', async () => {
    const { db, id, access } = await seed(['Lauf'])
    await setMemberRoles(db, id, ['coach'])
    await runSyncMembers(db, campai(['Vorstand 26/27']))
    await setMemberRoles(db, id, null)
    expect((await access()).roles).toEqual(['board'])
  })

  it('reports an unknown member', async () => {
    const { db, id } = await seed([])
    expect(await setMemberRoles(db, id, ['coach'])).toBe(true)
    expect(await setMemberRoles(db, id + 1, ['coach'])).toBe(false)
  })
})
