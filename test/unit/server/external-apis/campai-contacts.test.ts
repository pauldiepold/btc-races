import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CampaiContactsService } from '~~/server/external-apis/campai-contacts/contacts.service'

const contact = (id: string) => ({ _id: id, personal: {}, membership: {} })

type Request = { query: Record<string, string> }
const hasNoLeaveDate = ({ query }: Request) => query['membership.leaveDate'] === 'null'

beforeEach(() => {
  vi.stubGlobal('useRuntimeConfig', () => ({ campaiApiKeyContacts: 'key', campaiOrgId: 'org' }))
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('CampaiContactsService.getActiveMembers', () => {
  it('merges members with and without a leave date', async () => {
    vi.stubGlobal('$fetch', async (_: string, request: Request) =>
      hasNoLeaveDate(request) ? [contact('a'), contact('b')] : [contact('b'), contact('c')])

    const members = await new CampaiContactsService().getActiveMembers()

    expect(members.map(m => m._id)).toEqual(['a', 'b', 'c'])
  })

  it('fails instead of returning a partial list when Campai cannot answer a query', async () => {
    vi.stubGlobal('$fetch', async (_: string, request: Request) => {
      if (hasNoLeaveDate(request)) throw new Error('503')
      return [contact('c')]
    })

    await expect(new CampaiContactsService().getActiveMembers()).rejects.toThrow('503')
  })
})
