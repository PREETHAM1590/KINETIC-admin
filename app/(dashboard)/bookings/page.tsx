'use client'

import React, { useEffect, useState, useMemo } from 'react'
import { useAuth } from '@/components/AuthProvider'
import { KineticCard } from '@/components/KineticCard'
import { StatCard } from '@/components/StatCard'
import { subscribeToBookings, updateBookingStatus } from '@/lib/firestore'
import { cn } from '@/lib/utils'
import type { Booking, BookingStatus } from '@/types'
import {
  Calendar,
  Clock,
  CheckCircle,
  XCircle,
  Filter,
  Loader2,
  AlertTriangle,
  CalendarCheck,
  Percent,
} from 'lucide-react'

// ─── Types ────────────────────────────────────────────────────────────────────

type StatusFilter = 'all' | BookingStatus

// ─── Badge config ─────────────────────────────────────────────────────────────

const STATUS_BADGE: Record<BookingStatus, string> = {
  pending: 'bg-amber-950 text-amber-400 border border-amber-900',
  approved: 'bg-green-950 text-green-400 border border-green-900',
  rejected: 'bg-red-950 text-red-400 border border-red-900',
  cancelled: 'bg-zinc-800 text-zinc-400 border border-zinc-700',
  completed: 'bg-blue-950 text-blue-400 border border-blue-900',
}

const STATUS_LABEL: Record<BookingStatus, string> = {
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
  completed: 'Completed',
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function SkeletonBlock({ className = '' }: { className?: string }) {
  return <div className={`bg-[#27272a] animate-pulse rounded-xl ${className}`} />
}

function BookingsSkeleton() {
  return (
    <div className="p-6 space-y-6">
      <SkeletonBlock className="h-7 w-44" />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[0, 1, 2].map((i) => <SkeletonBlock key={i} className="h-28" />)}
      </div>
      <SkeletonBlock className="h-64" />
      <SkeletonBlock className="h-64" />
      <SkeletonBlock className="h-64" />
    </div>
  )
}

// ─── Approve / Reject button pair ─────────────────────────────────────────────

interface ApproveRejectProps {
  bookingId: string
  gymId: string
}

function ApproveReject({ bookingId, gymId }: ApproveRejectProps) {
  const [loading, setLoading] = useState<'approve' | 'reject' | null>(null)

  async function handle(status: 'approved' | 'rejected') {
    setLoading(status === 'approved' ? 'approve' : 'reject')
    try {
      await updateBookingStatus(gymId, bookingId, status)
    } finally {
      setLoading(null)
    }
  }

  return (
    <div className="flex items-center gap-2 shrink-0">
      <button
        disabled={loading !== null}
        onClick={() => handle('approved')}
        className="flex items-center gap-1.5 px-3 py-1.5 bg-[#D1FF26] text-black text-xs font-bold rounded-lg hover:bg-[#c5f020] transition-colors disabled:opacity-50 whitespace-nowrap"
      >
        {loading === 'approve' ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <CheckCircle className="w-3.5 h-3.5" />
        )}
        Approve
      </button>
      <button
        disabled={loading !== null}
        onClick={() => handle('rejected')}
        className="flex items-center gap-1.5 px-3 py-1.5 bg-[#27272a] text-red-400 text-xs font-bold rounded-lg hover:bg-red-950 hover:border-red-900 border border-transparent transition-colors disabled:opacity-50 whitespace-nowrap"
      >
        {loading === 'reject' ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <XCircle className="w-3.5 h-3.5" />
        )}
        Reject
      </button>
    </div>
  )
}

// ─── Booking row card ─────────────────────────────────────────────────────────

interface BookingRowProps {
  booking: Booking
  gymId: string
  showActions?: boolean
}

function BookingRow({ booking, gymId, showActions = false }: BookingRowProps) {
  return (
    <div className="flex items-center gap-3 p-3 bg-[#27272a] rounded-xl">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="text-sm font-semibold text-[#f4f4f5] truncate">{booking.userName}</p>
          <span
            className={cn(
              'text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0',
              STATUS_BADGE[booking.status]
            )}
          >
            {STATUS_LABEL[booking.status]}
          </span>
        </div>
        <div className="flex items-center gap-3 mt-0.5">
          <p className="text-xs text-[#71717a] truncate">{booking.serviceName}</p>
          <span className="text-xs text-[#52525b]">·</span>
          <p className="text-xs text-[#71717a] shrink-0">
            {new Date(booking.slotTime).toLocaleTimeString('en-IN', {
              hour: '2-digit',
              minute: '2-digit',
              hour12: true,
            })}
          </p>
        </div>
      </div>
      {showActions && booking.status === 'pending' && (
        <ApproveReject bookingId={booking.id} gymId={gymId} />
      )}
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function BookingsPage() {
  const { user } = useAuth()

  const [bookings, setBookings] = useState<Booking[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')

  useEffect(() => {
    if (!user?.gymId) return
    const unsub = subscribeToBookings(user.gymId, (data) => {
      setBookings(data)
      setLoading(false)
    })
    return unsub
  }, [user?.gymId])

  const {
    pendingBookings,
    todayBookings,
    upcomingBookings,
    approvedCount,
    approvalRate,
    hourGroups,
  } = useMemo(() => {
    const now = Date.now()
    const dayStart = new Date()
    dayStart.setHours(0, 0, 0, 0)
    const dayEnd = new Date()
    dayEnd.setHours(23, 59, 59, 999)

    const pending = bookings.filter((b) => b.status === 'pending')
    const today = bookings.filter(
      (b) => b.slotTime >= dayStart.getTime() && b.slotTime <= dayEnd.getTime()
    )
    const upcoming = bookings
      .filter((b) => b.slotTime > now && b.status !== 'cancelled' && b.status !== 'rejected')
      .sort((a, b) => a.slotTime - b.slotTime)

    const approved = bookings.filter((b) => b.status === 'approved' || b.status === 'completed')
    const decidedCount = bookings.filter(
      (b) => b.status === 'approved' || b.status === 'rejected' || b.status === 'completed'
    ).length
    const rate = decidedCount > 0 ? Math.round((approved.length / decidedCount) * 100) : 0

    // Group today's bookings by hour
    const groups: Record<number, Booking[]> = {}
    const sortedToday = [...today].sort((a, b) => a.slotTime - b.slotTime)
    for (const b of sortedToday) {
      const hour = new Date(b.slotTime).getHours()
      if (!groups[hour]) groups[hour] = []
      groups[hour].push(b)
    }

    return {
      pendingBookings: pending,
      todayBookings: today,
      upcomingBookings: upcoming,
      approvedCount: approved.length,
      approvalRate: rate,
      hourGroups: groups,
    }
  }, [bookings])

  if (loading) return <BookingsSkeleton />

  if (error) {
    return (
      <div className="p-6 flex flex-col items-center justify-center min-h-64 gap-4">
        <AlertTriangle className="w-10 h-10 text-red-400" />
        <p className="text-[#f4f4f5] font-semibold">{error}</p>
      </div>
    )
  }

  const STATUS_FILTERS: { key: StatusFilter; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'pending', label: 'Pending' },
    { key: 'approved', label: 'Approved' },
    { key: 'completed', label: 'Completed' },
  ]

  const hourKeys = Object.keys(hourGroups)
    .map(Number)
    .sort((a, b) => a - b)

  function formatHour(h: number): string {
    const ampm = h >= 12 ? 'PM' : 'AM'
    const hour12 = h % 12 || 12
    return `${hour12}:00 ${ampm}`
  }

  return (
    <div className="min-h-screen overflow-y-auto">
      <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6 pb-10">

        {/* ── Header ── */}
        <div>
          <h1 className="text-2xl font-black italic text-[#f4f4f5] tracking-tight">Bookings</h1>
          <p className="text-sm text-[#71717a] mt-0.5">{bookings.length} total bookings</p>
        </div>

        {/* ── Stats ── */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard
            label="Pending Approvals"
            value={pendingBookings.length}
            icon={<Clock className="w-4 h-4" />}
            highlight={pendingBookings.length > 0}
            trendLabel="Awaiting your decision"
          />
          <StatCard
            label="Today's Bookings"
            value={todayBookings.length}
            icon={<CalendarCheck className="w-4 h-4" />}
            trendLabel={`${todayBookings.filter((b) => b.status === 'completed').length} completed today`}
          />
          <StatCard
            label="Approval Rate"
            value={approvalRate}
            suffix="%"
            icon={<Percent className="w-4 h-4" />}
            trendLabel={`${approvedCount} approved total`}
          />
        </div>

        {/* ── Pending Approvals section ── */}
        <KineticCard>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-[#f4f4f5]">Pending Approvals</h2>
            {pendingBookings.length > 0 && (
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-900 text-amber-300">
                {pendingBookings.length}
              </span>
            )}
          </div>

          {pendingBookings.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <div className="w-10 h-10 rounded-full bg-green-950 flex items-center justify-center mb-2">
                <CheckCircle className="w-5 h-5 text-green-400" />
              </div>
              <p className="text-sm text-[#71717a]">All caught up!</p>
              <p className="text-xs text-[#52525b]">No bookings awaiting approval</p>
            </div>
          ) : (
            <div className="space-y-2">
              {pendingBookings.map((booking) => (
                <div
                  key={booking.id}
                  className="flex items-center gap-3 p-3 bg-[#27272a] rounded-xl"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-[#f4f4f5] truncate">{booking.userName}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <p className="text-xs text-[#71717a] truncate">{booking.serviceName}</p>
                      <span className="text-xs text-[#52525b]">·</span>
                      <p className="text-xs text-[#71717a] shrink-0">
                        {new Date(booking.slotTime).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                        })}{' '}
                        {new Date(booking.slotTime).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                          hour12: true,
                        })}
                      </p>
                    </div>
                  </div>
                  {user?.gymId && (
                    <ApproveReject bookingId={booking.id} gymId={user.gymId} />
                  )}
                </div>
              ))}
            </div>
          )}
        </KineticCard>

        {/* ── Today's Schedule ── */}
        <KineticCard>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-[#f4f4f5]">Today's Schedule</h2>
            <span className="text-xs text-[#71717a]">
              {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}
            </span>
          </div>

          {todayBookings.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <Calendar className="w-10 h-10 text-[#3f3f46] mb-2" />
              <p className="text-sm text-[#71717a]">No bookings today</p>
            </div>
          ) : (
            <div className="space-y-4">
              {hourKeys.map((hour) => (
                <div key={hour} className="flex gap-3">
                  {/* Hour label */}
                  <div className="flex flex-col items-center pt-1 shrink-0">
                    <span className="text-xs font-bold text-[#D1FF26] w-16 text-right">
                      {formatHour(hour)}
                    </span>
                    <div className="w-px flex-1 bg-[#27272a] mt-2" />
                  </div>
                  {/* Bookings in this hour */}
                  <div className="flex-1 space-y-2 pb-2">
                    {(hourGroups[hour] ?? []).map((booking) => (
                      <BookingRow
                        key={booking.id}
                        booking={booking}
                        gymId={user?.gymId ?? ''}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </KineticCard>

        {/* ── Upcoming Bookings ── */}
        <KineticCard>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-[#f4f4f5]">Upcoming Bookings</h2>

            {/* Filter chips */}
            <div className="flex items-center gap-1">
              <Filter className="w-3.5 h-3.5 text-[#71717a] mr-1" />
              {STATUS_FILTERS.map((f) => (
                <button
                  key={f.key}
                  onClick={() => setStatusFilter(f.key)}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap',
                    statusFilter === f.key
                      ? 'bg-[#D1FF26] text-black'
                      : 'text-[#71717a] hover:text-[#f4f4f5] hover:bg-[#27272a]'
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {upcomingBookings.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <Calendar className="w-10 h-10 text-[#3f3f46] mb-2" />
              <p className="text-sm text-[#71717a]">No upcoming bookings</p>
            </div>
          ) : (
            <div className="space-y-2 overflow-x-auto">
              {/* Table header */}
              <div className="hidden sm:grid grid-cols-[1fr_1fr_120px_100px] gap-3 px-3 py-2 text-xs font-semibold text-[#71717a] uppercase tracking-wide border-b border-[#27272a]">
                <span>Member</span>
                <span>Service</span>
                <span>Date &amp; Time</span>
                <span>Status</span>
              </div>

              {(statusFilter === 'all'
                ? upcomingBookings
                : upcomingBookings.filter((b) => b.status === statusFilter)
              ).slice(0, 50).map((booking) => (
                <div
                  key={booking.id}
                  className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_120px_100px] gap-2 sm:gap-3 items-center px-3 py-3 bg-[#27272a] rounded-xl sm:bg-transparent sm:rounded-none sm:border-b sm:border-[#27272a] sm:last:border-0 sm:py-2.5 sm:px-0"
                >
                  <p className="text-sm font-medium text-[#f4f4f5]">{booking.userName}</p>
                  <p className="text-sm text-[#71717a] truncate">{booking.serviceName}</p>
                  <p className="text-xs text-[#f4f4f5] whitespace-nowrap">
                    {new Date(booking.slotTime).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                    })}{' '}
                    <span className="text-[#71717a]">
                      {new Date(booking.slotTime).toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: true,
                      })}
                    </span>
                  </p>
                  <span
                    className={cn(
                      'text-[10px] font-bold px-2 py-0.5 rounded-full w-fit',
                      STATUS_BADGE[booking.status]
                    )}
                  >
                    {STATUS_LABEL[booking.status]}
                  </span>
                </div>
              ))}

              {upcomingBookings.length > 50 && (
                <p className="text-xs text-center text-[#71717a] py-3">
                  Showing 50 of {upcomingBookings.length} upcoming bookings
                </p>
              )}
            </div>
          )}
        </KineticCard>

      </div>
    </div>
  )
}
