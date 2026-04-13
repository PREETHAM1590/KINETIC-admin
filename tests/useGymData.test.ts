import {
  collectStreamErrors,
  createStreamState,
  getBlockingGymDataError,
  isAnyStreamLoading,
  type GymStreamsState,
} from '@/lib/gymData/contracts'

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
