import {
  collectStreamErrors,
  createStreamState,
  getBlockingGymDataError,
  isAnyStreamLoading,
  type GymStreamsState,
} from '@/lib/gymData/contracts'
import { computeGymStats } from '@/hooks/useGymData'

function makeStreams(overrides: Partial<GymStreamsState> = {}): GymStreamsState {
  return {
    members: createStreamState([], false, null),
    trainers: createStreamState([], false, null),
    services: createStreamState([], false, null),
    bookings: createStreamState([], false, null),
    conversations: createStreamState([], false, null),
    ...overrides,
  }
}

describe('gym data stream contracts', () => {
  it('collects stream-specific errors without any typing drift', () => {
    const streams = makeStreams({
      services: createStreamState([], false, 'services unavailable'),
      conversations: createStreamState([], false, 'chat stream degraded'),
    })

    expect(collectStreamErrors(streams)).toEqual({
      members: null,
      trainers: null,
      services: 'services unavailable',
      bookings: null,
      conversations: 'chat stream degraded',
    })
  })

  it('flags loading while any stream remains pending', () => {
    const streams = makeStreams({
      bookings: createStreamState([], true, null),
    })

    expect(isAnyStreamLoading(streams)).toBe(true)
  })

  it('does not block dashboard when a non-core stream fails', () => {
    const streams = makeStreams({
      services: createStreamState([], false, 'service listener failed'),
    })

    expect(getBlockingGymDataError(streams)).toBeNull()
  })

  it('blocks dashboard when a core stream fails before first data snapshot', () => {
    const streams = makeStreams({
      members: createStreamState([], false, 'member stream failed'),
    })

    expect(getBlockingGymDataError(streams)).toBe('member stream failed')
  })

  it('does not block dashboard if core stream has stale data despite error', () => {
    const streams = makeStreams({
      bookings: createStreamState([
        {
          id: 'b1',
          userId: 'u1',
          userName: 'A',
          serviceId: 'svc1',
          serviceName: 'Yoga',
          slotTime: Date.now(),
          status: 'pending',
          createdAt: Date.now(),
        },
      ], false, 'bookings listener failed'),
    })

    expect(getBlockingGymDataError(streams)).toBeNull()
  })
})

describe('computeGymStats', () => {
  it('composes deterministic dashboard metrics from stream payloads', () => {
    const now = Date.now()
    const members = [
      {
        id: 'm1',
        userId: 'u1',
        name: 'Active User',
        email: 'a@example.com',
        membershipTier: 'premium' as const,
        status: 'active' as const,
        joinDate: now - 30_000,
        expiryMs: now + 2 * 86_400_000,
        lastVisitMs: now - 2 * 86_400_000,
        billingPeriod: 'monthly' as const,
        price: 2000,
      },
      {
        id: 'm2',
        userId: 'u2',
        name: 'Paused User',
        email: 'p@example.com',
        membershipTier: 'basic' as const,
        status: 'paused' as const,
        joinDate: now - 80_000,
        expiryMs: now + 6 * 86_400_000,
        lastVisitMs: now - 30 * 86_400_000,
        billingPeriod: 'annual' as const,
        price: 12_000,
      },
    ]

    const bookings = [
      {
        id: 'b1',
        userId: 'u1',
        userName: 'Active User',
        serviceId: 'svc1',
        serviceName: 'Strength',
        slotTime: now,
        status: 'pending' as const,
        createdAt: now,
      },
      {
        id: 'b2',
        userId: 'u2',
        userName: 'Paused User',
        serviceId: 'svc2',
        serviceName: 'Yoga',
        slotTime: now - 3 * 86_400_000,
        status: 'approved' as const,
        createdAt: now - 3 * 86_400_000,
      },
    ]

    const stats = computeGymStats(members, bookings)

    expect(stats.activeMembers).toBe(1)
    expect(stats.expiringCount).toBe(1)
    expect(stats.atRiskCount).toBe(1)
    expect(stats.mrr).toBe(2000)
    expect(stats.pendingBookings).toBe(1)
    expect(stats.todayBookings).toBe(1)
  })
})
