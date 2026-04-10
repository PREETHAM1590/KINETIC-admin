import { useState, useEffect, useRef } from 'react'
import { useAuth } from '@/components/AuthProvider'
import {
  subscribeToMembers,
  subscribeToTrainers,
  subscribeToBookings,
  subscribeToServices,
} from '@/lib/firestore'
import { getAtRiskMembers, getExpiringMembers, calculateMRR } from '@/lib/analytics'
import type { Member, Trainer, ServiceItem, Booking } from '@/types'

interface GymStats {
  activeMembers: number
  expiringCount: number
  atRiskCount: number
  mrr: number
  pendingBookings: number
  todayBookings: number
}

interface GymDataState {
  members: Member[]
  trainers: Trainer[]
  services: ServiceItem[]
  bookings: Booking[]
  stats: GymStats
  isLoading: boolean
  error: string | null
}

const DEFAULT_STATE: GymDataState = {
  members: [],
  trainers: [],
  services: [],
  bookings: [],
  stats: {
    activeMembers: 0,
    expiringCount: 0,
    atRiskCount: 0,
    mrr: 0,
    pendingBookings: 0,
    todayBookings: 0,
  },
  isLoading: true,
  error: null,
}

function computeStats(members: Member[], bookings: Booking[]): GymStats {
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
  const [members, setMembers] = useState<Member[]>([])
  const [trainers, setTrainers] = useState<Trainer[]>([])
  const [services, setServices] = useState<ServiceItem[]>([])
  const [bookings, setBookings] = useState<Booking[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Track which subscriptions have received their first snapshot
  const loadedRef = useRef({ members: false, trainers: false, services: false, bookings: false })
  const [allLoaded, setAllLoaded] = useState(false)

  useEffect(() => {
    if (!user?.gymId) {
      setIsLoading(false)
      return
    }

    const gymId = user.gymId
    loadedRef.current = { members: false, trainers: false, services: false, bookings: false }

    function checkAllLoaded() {
      const { members: m, trainers: t, services: s, bookings: b } = loadedRef.current
      if (m && t && s && b) setAllLoaded(true)
    }

    const unsubMembers = subscribeToMembers(gymId, (data) => {
      setMembers(data)
      loadedRef.current.members = true
      checkAllLoaded()
    })

    const unsubTrainers = subscribeToTrainers(gymId, (data) => {
      setTrainers(data)
      loadedRef.current.trainers = true
      checkAllLoaded()
    })

    const unsubServices = subscribeToServices(gymId, (data) => {
      setServices(data)
      loadedRef.current.services = true
      checkAllLoaded()
    })

    const unsubBookings = subscribeToBookings(gymId, (data) => {
      setBookings(data)
      loadedRef.current.bookings = true
      checkAllLoaded()
    })

    return () => {
      unsubMembers()
      unsubTrainers()
      unsubServices()
      unsubBookings()
    }
  }, [user?.gymId])

  useEffect(() => {
    if (allLoaded) setIsLoading(false)
  }, [allLoaded])

  const stats = computeStats(members, bookings)

  return { members, trainers, services, bookings, stats, isLoading, error }
}
