import type {
  Booking,
  ConversationThread,
  Member,
  ServiceItem,
  Trainer,
} from '@/types'

export interface GymStats {
  activeMembers: number
  expiringCount: number
  atRiskCount: number
  mrr: number
  pendingBookings: number
  todayBookings: number
}

export interface StreamState<T> {
  data: NonNullable<T>
  isLoading: boolean
  error: string | null
}

export type MembersStreamState = StreamState<Member[]>
export type TrainersStreamState = StreamState<Trainer[]>
export type ServicesStreamState = StreamState<ServiceItem[]>
export type BookingsStreamState = StreamState<Booking[]>
export type ConversationsStreamState = StreamState<ConversationThread[]>

export interface GymStreamsState {
  members: MembersStreamState
  trainers: TrainersStreamState
  services: ServicesStreamState
  bookings: BookingsStreamState
  conversations: ConversationsStreamState
}

export interface GymDataState {
  members: Member[]
  trainers: Trainer[]
  services: ServiceItem[]
  bookings: Booking[]
  conversations: ConversationThread[]
  stats: GymStats
  isLoading: boolean
  error: string | null
  streamErrors: Record<keyof GymStreamsState, string | null>
}

export function createStreamState<T>(
  data: NonNullable<T>,
  isLoading = true,
  error: string | null = null
): StreamState<T> {
  return { data, isLoading, error }
}

export function collectStreamErrors(streams: GymStreamsState): Record<keyof GymStreamsState, string | null> {
  return {
    members: streams.members.error,
    trainers: streams.trainers.error,
    services: streams.services.error,
    bookings: streams.bookings.error,
    conversations: streams.conversations.error,
  }
}

export function isAnyStreamLoading(streams: GymStreamsState): boolean {
  return (
    streams.members.isLoading ||
    streams.trainers.isLoading ||
    streams.services.isLoading ||
    streams.bookings.isLoading ||
    streams.conversations.isLoading
  )
}

// Only block the whole dashboard when a core stream fails before yielding any data.
export function getBlockingGymDataError(streams: GymStreamsState): string | null {
  const coreOrder: Array<keyof Pick<GymStreamsState, 'members' | 'trainers' | 'bookings'>> = [
    'members',
    'trainers',
    'bookings',
  ]

  for (const key of coreOrder) {
    const stream = streams[key]
    if (stream.error && stream.data.length === 0) {
      return stream.error
    }
  }

  return null
}
