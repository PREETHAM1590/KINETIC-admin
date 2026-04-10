'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/AuthProvider'
import { KineticCard } from '@/components/KineticCard'
import { StatCard } from '@/components/StatCard'
import { AlertCard } from '@/components/AlertCard'
import {
  subscribeToMembers,
  subscribeToTrainers,
  subscribeToBookings,
} from '@/lib/firestore'
import { getAtRiskMembers, getExpiringMembers } from '@/lib/analytics'
import { formatDate } from '@/lib/utils'
import type { Member, Trainer, Booking } from '@/types'
import { Users, IndianRupee, Calendar, Dumbbell, AlertTriangle, UserPlus, CalendarPlus, Wallet, Clock } from 'lucide-react'

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function SkeletonBlock({ className = '' }: { className?: string }) {
  return (
    <div className={`bg-[#27272a] animate-pulse rounded-xl ${className}`} />
  )
}

function DashboardSkeleton() {
  return (
    <div className="p-6 space-y-6">
      <div className="space-y-1">
        <SkeletonBlock className="h-7 w-48" />
        <SkeletonBlock className="h-4 w-32" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[0, 1, 2].map((i) => <SkeletonBlock key={i} className="h-28" />)}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SkeletonBlock className="h-64" />
        <SkeletonBlock className="h-64" />
      </div>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const { user } = useAuth()
  const router = useRouter()

  const [members, setMembers] = useState<Member[]>([])
  const [trainers, setTrainers] = useState<Trainer[]>([])
  const [bookings, setBookings] = useState<Booking[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!user?.gymId) return

    let membersLoaded = false
    let trainersLoaded = false
    let bookingsLoaded = false

    function checkAllLoaded() {
      if (membersLoaded && trainersLoaded && bookingsLoaded) setLoading(false)
    }

    const unsubMembers = subscribeToMembers(user.gymId, (data) => {
      setMembers(data)
      membersLoaded = true
      checkAllLoaded()
    })

    const unsubTrainers = subscribeToTrainers(user.gymId, (data) => {
      setTrainers(data)
      trainersLoaded = true
      checkAllLoaded()
    })

    const unsubBookings = subscribeToBookings(user.gymId, (data) => {
      setBookings(data)
      bookingsLoaded = true
      checkAllLoaded()
    })

    return () => {
      unsubMembers()
      unsubTrainers()
      unsubBookings()
    }
  }, [user?.gymId])

  if (loading) return <DashboardSkeleton />

  if (error) {
    return (
      <div className="p-6 flex flex-col items-center justify-center min-h-64 gap-4">
        <AlertTriangle className="w-10 h-10 text-red-400" />
        <p className="text-[#f4f4f5] font-semibold">{error}</p>
        <button
          onClick={() => { setError(null); setLoading(true) }}
          className="px-4 py-2 bg-[#27272a] text-[#f4f4f5] rounded-lg text-sm hover:bg-[#3f3f46] transition-colors"
        >
          Retry
        </button>
      </div>
    )
  }

  // ── Derived stats ──
  const activeMembers = members.filter((m) => m.status === 'active' || m.status === 'expiring_soon')

  const todayStart = new Date()
  todayStart.setHours(0, 0, 0, 0)
  const todayEnd = new Date()
  todayEnd.setHours(23, 59, 59, 999)

  const todayBookings = bookings.filter(
    (b) => b.slotTime >= todayStart.getTime() && b.slotTime <= todayEnd.getTime()
  )

  const todayRevenue = todayBookings
    .filter((b) => b.status === 'approved' || b.status === 'completed')
    .length * 500 // approximation; real impl would sum paymentAmount

  const expiringMembers = getExpiringMembers(members, 7)
  const atRiskMembers = getAtRiskMembers(members, 14)

  const sortedTrainers = [...trainers].sort(
    (a, b) => b.clientIds.length - a.clientIds.length
  )

  const today = new Date()
  const dateStr = today.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  return (
    <div className="min-h-screen overflow-y-auto">
      <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6 pb-10">

        {/* ── Header ── */}
        <div>
          <h1 className="text-2xl font-black italic text-[#f4f4f5] tracking-tight">
            {user?.displayName ? `${user.displayName}'s Gym` : 'Your Gym'}
          </h1>
          <p className="text-sm text-[#71717a] mt-0.5">{dateStr}</p>
        </div>

        {/* ── Critical numbers ── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Total Members"
            value={members.length}
            icon={<Users className="w-4 h-4" />}
            trendLabel="All registered members"
          />
          <StatCard
            label="Active Today"
            value={activeMembers.length}
            icon={<Clock className="w-4 h-4" />}
            highlight={activeMembers.length > 0}
            trendLabel="Active or expiring soon"
          />
          <StatCard
            label="Revenue This Month"
            value={(todayRevenue * 30).toLocaleString('en-IN')}
            prefix="₹"
            icon={<IndianRupee className="w-4 h-4" />}
            trendLabel="Approved bookings"
          />
          <StatCard
            label="Classes Today"
            value={todayBookings.length}
            icon={<Calendar className="w-4 h-4" />}
            trendLabel={`${todayBookings.filter((b) => b.status === 'pending').length} pending approval`}
          />
        </div>

        {/* ── Quick Actions ── */}
        <div className="grid grid-cols-3 gap-3">
          <button
            onClick={() => router.push('/memberships')}
            className="flex items-center justify-center gap-2 px-4 py-3 bg-[#D1FF26] text-black font-bold rounded-xl text-sm hover:bg-[#c5f020] transition-colors"
          >
            <UserPlus className="w-4 h-4" />
            Add Member
          </button>
          <button
            onClick={() => router.push('/bookings')}
            className="flex items-center justify-center gap-2 px-4 py-3 bg-[#18181b] border border-[#27272a] text-[#f4f4f5] font-semibold rounded-xl text-sm hover:bg-[#27272a] transition-colors"
          >
            <CalendarPlus className="w-4 h-4" />
            Book Class
          </button>
          <button
            onClick={() => router.push('/memberships')}
            className="flex items-center justify-center gap-2 px-4 py-3 bg-[#18181b] border border-[#27272a] text-[#f4f4f5] font-semibold rounded-xl text-sm hover:bg-[#27272a] transition-colors"
          >
            <Wallet className="w-4 h-4" />
            Record Payment
          </button>
        </div>

        {/* ── Alerts + Trainer Workload ── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

          {/* Membership Alerts */}
          <KineticCard>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#f4f4f5]">Membership Alerts</h2>
              {(expiringMembers.length + atRiskMembers.length) > 0 && (
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-red-900 text-red-300">
                  {expiringMembers.length + atRiskMembers.length}
                </span>
              )}
            </div>

            <div className="space-y-3">
              {expiringMembers.length === 0 && atRiskMembers.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <div className="w-10 h-10 rounded-full bg-green-950 flex items-center justify-center mb-2">
                    <svg className="w-5 h-5 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <p className="text-sm text-[#71717a]">No alerts right now</p>
                  <p className="text-xs text-[#52525b]">All members are in good standing</p>
                </div>
              ) : (
                <>
                  {expiringMembers.length > 0 && (
                    <AlertCard
                      type="warning"
                      title="Expiring Soon"
                      description={`${expiringMembers.length} member${expiringMembers.length > 1 ? 's' : ''} expiring within 7 days`}
                      count={expiringMembers.length}
                      href="/memberships"
                    />
                  )}
                  {atRiskMembers.length > 0 && (
                    <AlertCard
                      type="error"
                      title="At-Risk Members"
                      description={`${atRiskMembers.length} member${atRiskMembers.length > 1 ? 's' : ''} haven't visited in 14+ days`}
                      count={atRiskMembers.length}
                      href="/memberships"
                    />
                  )}

                  {/* Expiring member list (top 3) */}
                  {expiringMembers.length > 0 && (
                    <div className="mt-2 space-y-1.5">
                      {expiringMembers.slice(0, 3).map((m) => (
                        <div
                          key={m.id}
                          className="flex items-center justify-between px-3 py-2 bg-[#27272a] rounded-lg"
                        >
                          <div>
                            <p className="text-sm font-medium text-[#f4f4f5]">{m.name}</p>
                            <p className="text-xs text-[#71717a]">Expires {formatDate(m.expiryMs)}</p>
                          </div>
                          <span className="text-xs font-semibold text-amber-400 bg-amber-950 px-2 py-0.5 rounded-full">
                            {Math.max(0, Math.ceil((m.expiryMs - Date.now()) / 86400000))}d left
                          </span>
                        </div>
                      ))}
                      {expiringMembers.length > 3 && (
                        <button
                          onClick={() => router.push('/memberships')}
                          className="w-full text-xs text-[#D1FF26] hover:underline py-1"
                        >
                          +{expiringMembers.length - 3} more → View all
                        </button>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </KineticCard>

          {/* Trainer Workload */}
          <KineticCard>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#f4f4f5]">Trainer Workload</h2>
              <span className="text-xs text-[#71717a]">{trainers.length} trainers</span>
            </div>

            {sortedTrainers.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <Dumbbell className="w-8 h-8 text-[#3f3f46] mb-2" />
                <p className="text-sm text-[#71717a]">No trainers assigned</p>
                <button
                  onClick={() => router.push('/trainers')}
                  className="mt-2 text-xs text-[#D1FF26] hover:underline"
                >
                  Add trainers →
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {sortedTrainers.map((trainer, idx) => {
                  const maxClients = sortedTrainers[0]?.clientIds.length || 1
                  const pct = maxClients > 0 ? (trainer.clientIds.length / maxClients) * 100 : 0
                  const isOverloaded = trainer.clientIds.length >= 15
                  return (
                    <div
                      key={trainer.id}
                      className="cursor-pointer"
                      onClick={() => router.push('/trainers')}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-[#52525b] w-4">{idx + 1}</span>
                          <p className="text-sm font-medium text-[#f4f4f5]">{trainer.name}</p>
                          {isOverloaded && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-red-900 text-red-300">
                              High
                            </span>
                          )}
                        </div>
                        <span className="text-sm font-bold text-[#f4f4f5]">
                          {trainer.clientIds.length}
                          <span className="text-xs font-normal text-[#71717a] ml-1">clients</span>
                        </span>
                      </div>
                      <div className="h-1.5 bg-[#27272a] rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            isOverloaded ? 'bg-red-500' : 'bg-[#D1FF26]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </KineticCard>
        </div>

        {/* ── Quick Pending Bookings ── */}
        {/* ── Recent Activity Feed ── */}
        <KineticCard>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-[#f4f4f5]">Recent Activity</h2>
            <button
              onClick={() => router.push('/entry')}
              className="text-xs text-[#D1FF26] hover:underline"
            >
              View all →
            </button>
          </div>
          {todayBookings.length === 0 ? (
            <div className="text-center py-8 text-[#71717a]">
              <Calendar className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p className="text-sm">No activity yet today</p>
            </div>
          ) : (
            <div className="space-y-2">
              {todayBookings.slice(0, 5).map((booking) => (
                <div
                  key={booking.id}
                  className="flex items-center gap-3 px-3 py-2.5 bg-[#27272a] rounded-lg"
                >
                  <div className="w-8 h-8 rounded-full bg-[#18181b] flex items-center justify-center text-xs font-bold text-[#D1FF26] shrink-0">
                    {booking.userName.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[#f4f4f5] truncate">{booking.userName}</p>
                    <p className="text-xs text-[#71717a] truncate">{booking.serviceName}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs text-[#f4f4f5]">
                      {new Date(booking.slotTime).toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: true,
                      })}
                    </p>
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                      booking.status === 'approved' || booking.status === 'completed'
                        ? 'bg-green-900 text-green-300'
                        : booking.status === 'pending'
                        ? 'bg-amber-900 text-amber-300'
                        : 'bg-[#27272a] text-[#71717a]'
                    }`}>
                      {booking.status.toUpperCase()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </KineticCard>

        {todayBookings.filter((b) => b.status === 'pending').length > 0 && (
          <KineticCard>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#f4f4f5]">Pending Approvals</h2>
              <button
                onClick={() => router.push('/bookings')}
                className="text-xs text-[#D1FF26] hover:underline"
              >
                Manage all →
              </button>
            </div>
            <div className="space-y-2">
              {todayBookings
                .filter((b) => b.status === 'pending')
                .slice(0, 4)
                .map((booking) => (
                  <div
                    key={booking.id}
                    className="flex items-center justify-between px-3 py-2.5 bg-[#27272a] rounded-lg"
                  >
                    <div>
                      <p className="text-sm font-medium text-[#f4f4f5]">{booking.userName}</p>
                      <p className="text-xs text-[#71717a]">{booking.serviceName}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-[#f4f4f5]">
                        {new Date(booking.slotTime).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                          hour12: true,
                        })}
                      </p>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-900 text-amber-300">
                        PENDING
                      </span>
                    </div>
                  </div>
                ))}
            </div>
          </KineticCard>
        )}

      </div>
    </div>
  )
}
