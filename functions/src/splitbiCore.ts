/**
 * Rules for TripBi's calls to SplitBi, kept free of Firebase so they can be tested.
 *
 * The browser sends only a trip ID and an action. Everything that decides what a person
 * may see or change (membership, group ID, email addresses) is read on the server.
 */

export type SplitBiAction = 'create' | 'summary' | 'expenses' | 'syncMembers' | 'invite'

export interface TripRecord {
  name: string
  createdBy: string
  members: string[]
  splitbiGroupId?: string | null
}

export interface Person {
  uid: string
  email: string
  displayName?: string
}

export interface Deps {
  getTrip(tripId: string): Promise<TripRecord | null>
  /** Email addresses come from the sign-in service, not from the trip, which members can edit. */
  getPeople(uids: string[]): Promise<Person[]>
  saveGroupId(tripId: string, groupId: string): Promise<void>
  callSplitBi<T>(path: string, init?: { method: 'POST'; body: unknown }): Promise<T>
}

export type RequestErrorCode = 'invalid-argument' | 'permission-denied' | 'failed-precondition'

export class RequestError extends Error {
  constructor(public code: RequestErrorCode, message: string) {
    super(message)
  }
}

const ID = /^[A-Za-z0-9_-]{1,128}$/
const ACTIONS: SplitBiAction[] = ['create', 'summary', 'expenses', 'syncMembers', 'invite']

export async function handleSplitBi(input: unknown, callerUid: string, deps: Deps): Promise<unknown> {
  const data = (input ?? {}) as Record<string, unknown>
  const { tripId, action } = data
  if (typeof tripId !== 'string' || !ID.test(tripId)) {
    throw new RequestError('invalid-argument', 'A trip is required.')
  }
  if (!ACTIONS.includes(action as SplitBiAction)) {
    throw new RequestError('invalid-argument', 'Unknown action.')
  }

  // The same answer for "no such trip" and "not your trip", so IDs cannot be probed.
  const trip = await deps.getTrip(tripId)
  if (!trip || !trip.members.includes(callerUid)) {
    throw new RequestError('permission-denied', 'You are not a member of this trip.')
  }

  if (action === 'create') return createGroup(tripId, trip, data.currency, deps)

  // Members can edit the trip, so the saved group ID could point to someone else's group.
  // Ask SplitBi which trip the group was made for before showing or changing anything.
  const groupId = trip.splitbiGroupId
  if (!groupId || !ID.test(groupId)) {
    throw new RequestError('failed-precondition', 'No expense group is linked to this trip.')
  }
  const group = await deps.callSplitBi<{ exists: boolean; externalId?: string }>(`/v1/groups/${groupId}/exists`)
  if (!group.exists || group.externalId !== tripId) {
    throw new RequestError('permission-denied', 'This expense group does not belong to this trip.')
  }

  switch (action as SplitBiAction) {
    case 'summary':
      return deps.callSplitBi(`/v1/groups/${groupId}/summary`)
    case 'expenses': {
      const params = new URLSearchParams()
      const limit = Number(data.limit)
      params.set('limit', String(Number.isInteger(limit) && limit > 0 ? Math.min(limit, 100) : 20))
      if (typeof data.cursor === 'string') params.set('cursor', data.cursor)
      return deps.callSplitBi(`/v1/groups/${groupId}/expenses?${params}`)
    }
    case 'syncMembers':
      return deps.callSplitBi(`/v1/groups/${groupId}/members`, {
        method: 'POST',
        body: { members: toMembers(await deps.getPeople(trip.members)) },
      })
    default: {
      const inviter = (await deps.getPeople([callerUid]))[0]
      if (!inviter) throw new RequestError('failed-precondition', 'Your account has no email address.')
      return deps.callSplitBi(`/v1/groups/${groupId}/invite`, {
        method: 'POST',
        body: { inviterName: inviter.displayName || inviter.email, inviterEmail: inviter.email },
      })
    }
  }
}

async function createGroup(tripId: string, trip: TripRecord, currency: unknown, deps: Deps) {
  if (trip.splitbiGroupId) {
    throw new RequestError('failed-precondition', 'This trip already has an expense group.')
  }
  if (typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency)) {
    throw new RequestError('invalid-argument', 'A currency is required.')
  }
  const people = await deps.getPeople([...new Set([trip.createdBy, ...trip.members])])
  const creator = people.find((p) => p.uid === trip.createdBy)
  if (!creator) throw new RequestError('failed-precondition', 'Creator email not found.')

  const result = await deps.callSplitBi<{ groupId: string }>('/v1/groups', {
    method: 'POST',
    body: {
      // SplitBi allows 100 characters.
      name: `${trip.name.slice(0, 91)} Expenses`,
      currency,
      creatorEmail: creator.email,
      members: toMembers(people),
      externalId: tripId,
      externalSource: 'tripbi',
    },
  })
  await deps.saveGroupId(tripId, result.groupId)
  return result
}

const toMembers = (people: Person[]) => people.map(({ email, displayName }) => ({ email, displayName }))
