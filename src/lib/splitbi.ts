/**
 * SplitBi client for TripBi.
 *
 * Calls TripBi's own Cloud Function (functions/src/splitbi.ts), which checks that the
 * person belongs to the trip and then calls SplitBi. No SplitBi key is in the web code.
 */

import { httpsCallable } from 'firebase/functions'
import { functions } from './firebase'

// =============================================================================
// Types (matching SplitBi API types)
// =============================================================================

export interface MemberBalanceInfo {
  userId: string
  email: string
  displayName: string
  balance: number // Positive = owed money, Negative = owes money
  totalPaid: number
  totalOwed: number
}

export interface SimplifiedDebtInfo {
  from: string // User ID who owes
  to: string // User ID who is owed
  amount: number
}

export interface ExpenseSplitInfo {
  userId: string
  amount: number
}

export interface ExpenseInfo {
  id: string
  description: string
  amount: number
  currency: string
  category: string
  paidBy: string
  paidByName: string
  expenseDate: string
  splitMethod: string
  splits: ExpenseSplitInfo[]
  createdAt: string
}

export interface GroupSummary {
  group: {
    id: string
    name: string
    currency: string
    memberCount: number
    externalId?: string
    externalSource?: string
  }
  totalSpent: number
  expenseCount: number
  memberBalances: MemberBalanceInfo[]
  simplifiedDebts: SimplifiedDebtInfo[]
  lastUpdated: string
}

export interface CreateGroupResult {
  groupId: string
  groupName: string
  currency: string
  memberCount: number
  createdAt: string
}

// =============================================================================
// Calls
// =============================================================================

async function call<T>(tripId: string, action: string, extra: Record<string, unknown> = {}): Promise<T> {
  const splitbi = httpsCallable<Record<string, unknown>, T>(functions, 'splitbi')
  return (await splitbi({ ...extra, tripId, action })).data
}

export const splitbiApi = {
  /** Create the trip's expense group. The function also saves the group ID on the trip. */
  createGroup: (tripId: string, currency: string) =>
    call<CreateGroupResult>(tripId, 'create', { currency }),

  /** Balances and debts. */
  getGroupSummary: (tripId: string) => call<GroupSummary>(tripId, 'summary'),

  /** Expenses, newest first. */
  getGroupExpenses: (tripId: string, options: { limit?: number; cursor?: string } = {}) =>
    call<{ expenses: ExpenseInfo[] }>(tripId, 'expenses', options),

  /** Add everyone on the trip to the expense group. */
  syncMembers: (tripId: string) => call<{ addedCount: number }>(tripId, 'syncMembers'),

  /** Email the group's members an invitation from the signed-in person. */
  sendInvites: (tripId: string) =>
    call<{ sentCount: number; skippedCount: number; failedCount: number }>(tripId, 'invite'),
}

export default splitbiApi
