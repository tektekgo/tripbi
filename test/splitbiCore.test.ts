import { describe, expect, it, vi } from 'vitest'
import { handleSplitBi, type Deps, type TripRecord } from '../functions/src/splitbiCore'

const trip: TripRecord = { name: 'Rome', createdBy: 'ana', members: ['ana', 'ben'], splitbiGroupId: 'g1' }

function setup(record: TripRecord | null = trip, groupTrip = 't1') {
  const callSplitBi = vi.fn<(path: string, init?: unknown) => Promise<unknown>>(async (path) =>
    path.endsWith('/exists') ? { exists: true, externalId: groupTrip } : { groupId: 'new', path })
  const deps = {
    getTrip: vi.fn(async () => record),
    getPeople: vi.fn(async (uids: string[]) => uids.map((uid) => ({ uid, email: `${uid}@example.com`, displayName: uid }))),
    saveGroupId: vi.fn(async () => {}),
    callSplitBi,
  }
  return { deps: deps as unknown as Deps, callSplitBi, saveGroupId: deps.saveGroupId }
}

describe('handleSplitBi', () => {
  it('returns the summary to a trip member', async () => {
    const { deps } = setup()
    await expect(handleSplitBi({ tripId: 't1', action: 'summary' }, 'ben', deps))
      .resolves.toMatchObject({ path: '/v1/groups/g1/summary' })
  })

  it.each(['create', 'summary', 'expenses', 'syncMembers', 'invite'])('refuses %s from someone outside the trip', async (action) => {
    const { deps, callSplitBi } = setup()
    await expect(handleSplitBi({ tripId: 't1', action, currency: 'EUR' }, 'eve', deps)).rejects.toMatchObject({ code: 'permission-denied' })
    expect(callSplitBi).not.toHaveBeenCalled()
  })

  it('gives the same answer for a trip that does not exist', async () => {
    const { deps } = setup(null)
    await expect(handleSplitBi({ tripId: 't9', action: 'summary' }, 'ana', deps)).rejects.toMatchObject({ code: 'permission-denied' })
  })

  it.each(['summary', 'expenses', 'syncMembers', 'invite'])('refuses %s when the saved group belongs to another trip', async (action) => {
    const { deps, callSplitBi } = setup(trip, 'other-trip')
    await expect(handleSplitBi({ tripId: 't1', action }, 'ana', deps)).rejects.toMatchObject({ code: 'permission-denied' })
    expect(callSplitBi).toHaveBeenCalledTimes(1)
  })

  it('ignores a group ID or email addresses sent by the browser', async () => {
    const { deps, callSplitBi } = setup()
    await handleSplitBi({ tripId: 't1', action: 'invite', groupId: 'g2', inviterEmail: 'x@example.com', memberEmails: ['y@example.com'] }, 'ben', deps)
    expect(callSplitBi).toHaveBeenLastCalledWith('/v1/groups/g1/invite', {
      method: 'POST', body: { inviterName: 'ben', inviterEmail: 'ben@example.com' },
    })
  })

  it('creates a group for the trip and saves its ID', async () => {
    const { deps, callSplitBi, saveGroupId } = setup({ ...trip, splitbiGroupId: null })
    await handleSplitBi({ tripId: 't1', action: 'create', currency: 'EUR' }, 'ben', deps)
    expect(callSplitBi).toHaveBeenCalledWith('/v1/groups', expect.objectContaining({
      body: expect.objectContaining({ creatorEmail: 'ana@example.com', externalId: 't1', currency: 'EUR' }),
    }))
    expect(saveGroupId).toHaveBeenCalledWith('t1', 'new')
  })

  it('does not create a second group', async () => {
    const { deps } = setup()
    await expect(handleSplitBi({ tripId: 't1', action: 'create', currency: 'EUR' }, 'ana', deps)).rejects.toMatchObject({ code: 'failed-precondition' })
  })

  it.each([[{ tripId: 'a/b', action: 'summary' }], [{ tripId: 't1', action: 'delete' }], [null]])('refuses bad input %j', async (input) => {
    const { deps } = setup()
    await expect(handleSplitBi(input, 'ana', deps)).rejects.toMatchObject({ code: 'invalid-argument' })
  })
})
