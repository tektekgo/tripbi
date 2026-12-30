/**
 * SplitBi Integration Hook
 *
 * Provides expense tracking functionality for a trip.
 * Handles creating groups, fetching summaries, and syncing members.
 */

import { useState, useCallback, useEffect } from 'react'
import { doc, updateDoc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import splitbiApi, { GroupSummary, ExpenseInfo } from '../lib/splitbi'
import { Trip } from '../types'

interface UseSplitBiResult {
  // State
  isLoading: boolean
  error: string | null
  summary: GroupSummary | null
  expenses: ExpenseInfo[]

  // Actions
  createExpenseGroup: (trip: Trip, currency?: string) => Promise<string | null>
  fetchSummary: () => Promise<void>
  fetchExpenses: (limit?: number) => Promise<void>
  syncMembers: () => Promise<void>
  sendInviteEmails: () => Promise<{ sentCount: number; failedCount: number } | null>
  unlinkExpenseGroup: () => Promise<void>
  clearError: () => void
}

export function useSplitBi(trip: Trip | null): UseSplitBiResult {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [summary, setSummary] = useState<GroupSummary | null>(null)
  const [expenses, setExpenses] = useState<ExpenseInfo[]>([])

  const tripId = trip?.id
  const groupId = trip?.splitbiGroupId

  // Clear error
  const clearError = useCallback(() => setError(null), [])

  // Fetch summary when trip has a linked group
  const fetchSummary = useCallback(async () => {
    if (!groupId || !tripId) return

    setIsLoading(true)
    setError(null)

    try {
      const data = await splitbiApi.getGroupSummary(tripId)
      setSummary(data)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch expense summary'
      setError(message)
      console.error('SplitBi fetchSummary error:', err)
    } finally {
      setIsLoading(false)
    }
  }, [groupId, tripId])

  // Fetch expenses
  const fetchExpenses = useCallback(
    async (limit = 20) => {
      if (!groupId || !tripId) return

      setIsLoading(true)
      setError(null)

      try {
        const data = await splitbiApi.getGroupExpenses(tripId, { limit })
        setExpenses(data.expenses)
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to fetch expenses'
        setError(message)
        console.error('SplitBi fetchExpenses error:', err)
      } finally {
        setIsLoading(false)
      }
    },
    [groupId, tripId]
  )

  // Create expense group for trip
  const createExpenseGroup = useCallback(
    async (tripToLink: Trip, currency = 'USD'): Promise<string | null> => {
      if (tripToLink.splitbiGroupId) {
        setError('Trip already has an expense group linked')
        return tripToLink.splitbiGroupId
      }

      setIsLoading(true)
      setError(null)

      try {
        const result = await splitbiApi.createGroup(tripToLink.id, currency)
        return result.groupId
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to create expense group'
        setError(message)
        console.error('SplitBi createExpenseGroup error:', err)
        return null
      } finally {
        setIsLoading(false)
      }
    },
    []
  )

  // Sync members from trip to SplitBi group
  const syncMembers = useCallback(
    async () => {
      if (!groupId || !tripId) {
        setError('No expense group linked to this trip')
        return
      }

      setIsLoading(true)
      setError(null)

      try {
        await splitbiApi.syncMembers(tripId)
        // Refresh summary to show updated member count
        await fetchSummary()
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to sync members'
        setError(message)
        console.error('SplitBi syncMembers error:', err)
      } finally {
        setIsLoading(false)
      }
    },
    [groupId, tripId, fetchSummary]
  )

  // Send invite emails to group members
  const sendInviteEmails = useCallback(
    async () => {
      if (!groupId || !tripId) {
        setError('No expense group linked to this trip')
        return null
      }

      setIsLoading(true)
      setError(null)

      try {
        const result = await splitbiApi.sendInvites(tripId)
        return { sentCount: result.sentCount, failedCount: result.failedCount }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to send invite emails'
        setError(message)
        console.error('SplitBi sendInviteEmails error:', err)
        return null
      } finally {
        setIsLoading(false)
      }
    },
    [groupId, tripId]
  )

  // Unlink expense group from trip
  const unlinkExpenseGroup = useCallback(async () => {
    if (!trip) return

    setIsLoading(true)
    setError(null)

    try {
      // Just remove the link, don't delete the SplitBi group
      const tripRef = doc(db, 'trips', trip.id)
      await updateDoc(tripRef, {
        splitbiGroupId: null,
      })

      setSummary(null)
      setExpenses([])
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to unlink expense group'
      setError(message)
      console.error('SplitBi unlinkExpenseGroup error:', err)
    } finally {
      setIsLoading(false)
    }
  }, [trip])

  // Auto-fetch summary when group ID is available
  useEffect(() => {
    if (groupId) {
      fetchSummary()
    } else {
      setSummary(null)
      setExpenses([])
    }
  }, [groupId, fetchSummary])

  return {
    isLoading,
    error,
    summary,
    expenses,
    createExpenseGroup,
    fetchSummary,
    fetchExpenses,
    syncMembers,
    sendInviteEmails,
    unlinkExpenseGroup,
    clearError,
  }
}

export default useSplitBi
