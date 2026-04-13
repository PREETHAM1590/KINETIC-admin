import { useMemo } from 'react'
import { useAuth } from '@/components/AuthProvider'
import { getAtRiskMembers, getExpiringMembers, calculateMRR } from '@/lib/analytics'
import { useMembersStream } from '@/hooks/useMembersStream'
import { useTrainersStream } from '@/hooks/useTrainersStream'
import { useServicesStream } from '@/hooks/useServicesStream'
import { useBookingsStream } from '@/hooks/useBookingsStream'
import { useConversationsStream } from '@/hooks/useConversationsStream'
import {
  collectStreamErrors,
  getBlockingGymDataError,
  isAnyStreamLoading,
  type GymDataState,
  type GymStats,
  type GymStreamsState,
} from '@/lib/gymData/contracts'
import type { Booking, Member } from '@/types'

export function computeGymStats(members: Member[], bookings: Booking[]): GymStats {
  const activeMembers = members.filter((m) => m.status === 'active')
  const todayStart = new Date()
  todayStart.setHours(0, 0, 0, 0)

  return {
    activeMembers: activeMembers.length,
    expiringCount: getExpiringMembers(members).length,
    atRiskCount: getAtRiskMembers(members).length,
    mrr: calculateMRR(activeMembers),
    pendingBookings: bookings.filter((b) => b.status === 'pending').length,
    todayBookings: bookings.filter((b) => b.slotTime >= todayStart.getTime()).length,
  }
}

export function useGymData(): GymDataState {
  const { user } = useAuth()
  const gymId = user?.gymId ?? null

  const members = useMembersStream(gymId)
  const trainers = useTrainersStream(gymId)
  const services = useServicesStream(gymId)
  const bookings = useBookingsStream(gymId)
  const conversations = useConversationsStream(gymId)

  const streams: GymStreamsState = {
    members,
    trainers,
    services,
    bookings,
    conversations,
  }

  const stats = useMemo(() => computeGymStats(members.data, bookings.data), [members.data, bookings.data])
  const isLoading = isAnyStreamLoading(streams)
  const streamErrors = collectStreamErrors(streams)
  const error = getBlockingGymDataError(streams)

  return {
    members: members.data,
    trainers: trainers.data,
    services: services.data,
    bookings: bookings.data,
    conversations: conversations.data,
    stats,
    isLoading,
    error,
    streamErrors,
  }
}
