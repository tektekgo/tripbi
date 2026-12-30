/**
 * The only place TripBi talks to SplitBi. The API key stays in Secret Manager and never
 * reaches the browser. The rules are in splitbiCore.ts.
 */
import * as functions from 'firebase-functions/v1'
import { defineSecret } from 'firebase-functions/params'
import { getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'
import { handleSplitBi, RequestError, type Deps, type Person, type TripRecord } from './splitbiCore'

const splitbiApiKey = defineSecret('SPLITBI_API_KEY')

// Each TripBi project talks to its own SplitBi. A project that is not listed gets a clear
// error instead of another environment's data.
const SPLITBI_API_URLS: Record<string, string> = {
  'tripbi-dev': 'https://us-central1-splitbi-dev.cloudfunctions.net/api',
}

if (getApps().length === 0) initializeApp()

const deps: Deps = {
  async getTrip(tripId) {
    const snap = await getFirestore().collection('trips').doc(tripId).get()
    return snap.exists ? (snap.data() as TripRecord) : null
  },
  async getPeople(uids) {
    const people: Person[] = []
    for (let i = 0; i < uids.length; i += 100) {
      const { users } = await getAuth().getUsers(uids.slice(i, i + 100).map((uid) => ({ uid })))
      for (const u of users) {
        if (u.email) people.push({ uid: u.uid, email: u.email, displayName: u.displayName })
      }
    }
    return people
  },
  async saveGroupId(tripId, groupId) {
    await getFirestore().collection('trips').doc(tripId).update({ splitbiGroupId: groupId })
  },
  async callSplitBi<T>(path: string, init?: { method: 'POST'; body: unknown }): Promise<T> {
    const base = SPLITBI_API_URLS[process.env.GCLOUD_PROJECT ?? '']
    if (!base) throw new RequestError('failed-precondition', 'Expense tracking is not set up here yet.')
    const response = await fetch(base + path, {
      method: init?.method ?? 'GET',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${splitbiApiKey.value().trim()}` },
      body: init ? JSON.stringify(init.body) : undefined,
      signal: AbortSignal.timeout(20_000),
    })
    const result = (await response.json()) as { success: boolean; data: T; error?: { code?: string } }
    if (!result.success) throw new Error(`SplitBi answered ${response.status} ${result.error?.code ?? ''}`)
    return result.data
  },
}

export const splitbi = functions
  .runWith({ secrets: [splitbiApiKey], maxInstances: 5 })
  .https.onCall(async (data: unknown, context) => {
    if (!context.auth) {
      throw new functions.https.HttpsError('unauthenticated', 'You must be signed in.')
    }
    try {
      return await handleSplitBi(data, context.auth.uid, deps)
    } catch (error) {
      if (error instanceof RequestError) throw new functions.https.HttpsError(error.code, error.message)
      console.error('SplitBi call failed:', error)
      throw new functions.https.HttpsError('internal', 'Could not reach SplitBi. Try again in a moment.')
    }
  })
