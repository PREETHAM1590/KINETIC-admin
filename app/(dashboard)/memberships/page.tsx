'use client'

import React, { useEffect, useState, useRef } from 'react'
import { useAuth } from '@/components/AuthProvider'
import { KineticCard } from '@/components/KineticCard'
import { StatCard } from '@/components/StatCard'
import { subscribeToMembers, updateMember } from '@/lib/firestore'
import { getFunctions, httpsCallable } from 'firebase/functions'
import app from '@/lib/firebase'
import { calculateMRR } from '@/lib/analytics'
import { formatDate, cn } from '@/lib/utils'
import type { Member, MembershipTier, MembershipStatus } from '@/types'
import { AddMemberDialog } from '@/components/AddMemberDialog'
import { MemberDetailDialog } from '@/components/MemberDetailDialog'
import {
  Search,
  MoreVertical,
  Pause,
  RefreshCw,
  ArrowUpCircle,
  CalendarClock,
  Loader2,
  AlertTriangle,
  Users,
  IndianRupee,
  TrendingUp,
  UserPlus,
  KeyRound,
} from 'lucide-react'

// ─── Types ────────────────────────────────────────────────────────────────────

type FilterTab = 'all' | MembershipStatus

// ─── Badge helpers ────────────────────────────────────────────────────────────

const TIER_BADGE: Record<MembershipTier, string> = {
  basic: 'bg-zinc-800 text-zinc-300 border border-zinc-700',
  standard: 'bg-purple-950 text-purple-300 border border-purple-800',
  premium: 'bg-blue-950 text-blue-300 border border-blue-800',
  elite: 'bg-[#D1FF26]/10 text-[#D1FF26] border border-[#D1FF26]/30',
}

const STATUS_BADGE: Record<MembershipStatus, string> = {
  active: 'bg-green-950 text-green-400 border border-green-900',
  expiring_soon: 'bg-amber-950 text-amber-400 border border-amber-900',
  paused: 'bg-blue-950 text-blue-400 border border-blue-900',
  expired: 'bg-red-950 text-red-400 border border-red-900',
}

const STATUS_LABEL: Record<MembershipStatus, string> = {
  active: 'Active',
  expiring_soon: 'Expiring Soon',
  paused: 'Paused',
  expired: 'Expired',
}

const TIER_LABEL: Record<MembershipTier, string> = {
  basic: 'Basic',
  standard: 'Standard',
  premium: 'Premium',
  elite: 'Elite',
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function SkeletonBlock({ className = '' }: { className?: string }) {
  return <div className={`bg-[#27272a] animate-pulse rounded-xl ${className}`} />
}

function MembershipsSkeleton() {
  return (
    <div className="p-6 space-y-6">
      <SkeletonBlock className="h-7 w-44" />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[0, 1, 2].map((i) => <SkeletonBlock key={i} className="h-28" />)}
      </div>
      <SkeletonBlock className="h-12" />
      <SkeletonBlock className="h-[400px]" />
    </div>
  )
}

// ─── Row actions dropdown ─────────────────────────────────────────────────────

interface RowActionsProps {
  member: Member
  gymId: string
  onAction: () => void
}

function RowActions({ member, gymId, onAction }: RowActionsProps) {
  const [open, setOpen] = useState(false)
  const [changingTier, setChangingTier] = useState(false)
  const [pendingTier, setPendingTier] = useState<MembershipTier>(member.membershipTier)
  const [loading, setLoading] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false)
        setChangingTier(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  async function handlePause() {
    setLoading(true)
    try {
      await updateMember(gymId, member.id, {
        status: 'paused',
        pausedUntilMs: Date.now() + 30 * 24 * 60 * 60 * 1000,
      })
      onAction()
    } finally {
      setLoading(false)
      setOpen(false)
    }
  }

  async function handleExtend() {
    setLoading(true)
    try {
      await updateMember(gymId, member.id, {
        expiryMs: member.expiryMs + 30 * 24 * 60 * 60 * 1000,
      })
      onAction()
    } finally {
      setLoading(false)
      setOpen(false)
    }
  }

  async function handleRenew() {
    setLoading(true)
    try {
      await updateMember(gymId, member.id, { status: 'active' })
      onAction()
    } finally {
      setLoading(false)
      setOpen(false)
    }
  }

  async function handleResetPassword() {
    setLoading(true)
    try {
      const functions = getFunctions(app, 'us-central1')
      const triggerPasswordReset = httpsCallable<{ gymId: string; email: string }, { success: boolean; message: string }>(functions, 'triggerPasswordReset')
      await triggerPasswordReset({ gymId, email: member.email })
      alert(`Password reset email sent to ${member.email}`)
      onAction()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to send reset email'
      alert(msg)
    } finally {
      setLoading(false)
      setOpen(false)
    }
  }

  async function handleChangeTier() {
    if (pendingTier === member.membershipTier) {
      setChangingTier(false)
      return
    }
    setLoading(true)
    try {
      await updateMember(gymId, member.id, { membershipTier: pendingTier })
      onAction()
    } finally {
      setLoading(false)
      setOpen(false)
      setChangingTier(false)
    }
  }

  return (
    <div ref={ref} className="relative">
      <button
        disabled={loading}
        onClick={(e) => { e.stopPropagation(); setOpen((o) => !o) }}
        className="p-1.5 rounded-lg hover:bg-[#27272a] transition-colors text-[#71717a] hover:text-[#f4f4f5] disabled:opacity-50"
      >
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <MoreVertical className="w-4 h-4" />}
      </button>

      {open && (
        <div className="absolute right-0 top-8 z-50 bg-[#18181b] border border-[#27272a] rounded-xl shadow-xl w-52 py-1 overflow-hidden">
          {changingTier ? (
            <div className="px-3 py-3 space-y-3">
              <p className="text-xs font-semibold text-[#71717a] uppercase tracking-wide">Change Tier</p>
              <select
                value={pendingTier}
                onChange={(e) => setPendingTier(e.target.value as MembershipTier)}
                className="w-full bg-[#27272a] text-[#f4f4f5] border border-[#3f3f46] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#D1FF26]"
              >
                <option value="basic">Basic</option>
                <option value="standard">Standard</option>
                <option value="premium">Premium</option>
                <option value="elite">Elite</option>
              </select>
              <div className="flex gap-2">
                <button
                  onClick={handleChangeTier}
                  className="flex-1 bg-[#D1FF26] text-black text-xs font-bold py-1.5 rounded-lg hover:bg-[#c5f020] transition-colors"
                >
                  Apply
                </button>
                <button
                  onClick={() => setChangingTier(false)}
                  className="flex-1 bg-[#27272a] text-[#f4f4f5] text-xs font-bold py-1.5 rounded-lg hover:bg-[#3f3f46] transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <>
              <button
                onClick={(e) => { e.stopPropagation(); setChangingTier(true) }}
                className="flex items-center gap-2.5 w-full px-3 py-2.5 text-sm text-[#f4f4f5] hover:bg-[#27272a] transition-colors"
              >
                <ArrowUpCircle className="w-4 h-4 text-[#D1FF26]" />
                Change Tier
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); handleExtend() }}
                className="flex items-center gap-2.5 w-full px-3 py-2.5 text-sm text-[#f4f4f5] hover:bg-[#27272a] transition-colors"
              >
                <CalendarClock className="w-4 h-4 text-blue-400" />
                Extend 30 Days
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); handleRenew() }}
                className="flex items-center gap-2.5 w-full px-3 py-2.5 text-sm text-[#f4f4f5] hover:bg-[#27272a] transition-colors"
              >
                <RefreshCw className="w-4 h-4 text-green-400" />
                Mark Renewed
              </button>
              {member.status !== 'paused' && (
                <button
                  onClick={(e) => { e.stopPropagation(); handlePause() }}
                  className="flex items-center gap-2.5 w-full px-3 py-2.5 text-sm text-[#f4f4f5] hover:bg-[#27272a] transition-colors"
                >
                  <Pause className="w-4 h-4 text-amber-400" />
                  Pause Membership
                </button>
              )}
              <div className="border-t border-[#27272a] my-1" />
              <button
                onClick={(e) => { e.stopPropagation(); handleResetPassword() }}
                className="flex items-center gap-2.5 w-full px-3 py-2.5 text-sm text-[#f4f4f5] hover:bg-[#27272a] transition-colors"
              >
                <KeyRound className="w-4 h-4 text-purple-400" />
                Reset Password
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function MembershipsPage() {
  const { user } = useAuth()

  const [members, setMembers] = useState<Member[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<FilterTab>('all')
  const [search, setSearch] = useState('')
  const [showAddDialog, setShowAddDialog] = useState(false)
  const [selectedMember, setSelectedMember] = useState<Member | null>(null)

  useEffect(() => {
    if (!user?.gymId) return
    const unsub = subscribeToMembers(user.gymId, (data) => {
      setMembers(data)
      setLoading(false)
    })
    return unsub
  }, [user?.gymId])

  if (loading) return <MembershipsSkeleton />

  if (error) {
    return (
      <div className="p-6 flex flex-col items-center justify-center min-h-64 gap-4">
        <AlertTriangle className="w-10 h-10 text-red-400" />
        <p className="text-[#f4f4f5] font-semibold">{error}</p>
      </div>
    )
  }

  // ── Derived ──
  const activeOnes = members.filter((m) => m.status === 'active')
  const expiringOnes = members.filter((m) => m.status === 'expiring_soon')
  const pausedOnes = members.filter((m) => m.status === 'paused')
  const expiredOnes = members.filter((m) => m.status === 'expired')

  const mrr = calculateMRR(activeOnes)

  const TABS: { key: FilterTab; label: string; count: number }[] = [
    { key: 'all', label: 'All', count: members.length },
    { key: 'active', label: 'Active', count: activeOnes.length },
    { key: 'expiring_soon', label: 'Expiring Soon', count: expiringOnes.length },
    { key: 'paused', label: 'Paused', count: pausedOnes.length },
    { key: 'expired', label: 'Expired', count: expiredOnes.length },
  ]

  const filtered = members
    .filter((m) => activeTab === 'all' || m.status === activeTab)
    .filter((m) =>
      search.trim() === '' ||
      m.name.toLowerCase().includes(search.toLowerCase()) ||
      m.email.toLowerCase().includes(search.toLowerCase())
    )

  return (
    <div className="min-h-screen overflow-y-auto">
      <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6 pb-10">

        {/* ── Header ── */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-black italic text-[#f4f4f5] tracking-tight">Memberships</h1>
            <p className="text-sm text-[#71717a] mt-0.5">{members.length} total members</p>
          </div>
          <button
            onClick={() => setShowAddDialog(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-[#D1FF26] text-black hover:bg-[#c5f020] transition-colors"
          >
            <UserPlus className="w-4 h-4" />
            Add Member
          </button>
        </div>

        {user?.gymId && (
          <AddMemberDialog
            open={showAddDialog}
            onClose={() => setShowAddDialog(false)}
            gymId={user.gymId}
          />
        )}

        <MemberDetailDialog
          open={!!selectedMember}
          onClose={() => setSelectedMember(null)}
          member={selectedMember}
        />

        {/* ── Revenue summary ── */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard
            label="Monthly Recurring Revenue"
            value={Math.round(mrr).toLocaleString('en-IN')}
            prefix="₹"
            icon={<IndianRupee className="w-4 h-4" />}
            highlight
            trendLabel="Based on active memberships"
          />
          <StatCard
            label="Active Members"
            value={activeOnes.length + expiringOnes.length}
            icon={<Users className="w-4 h-4" />}
            trendLabel={`${expiringOnes.length} expiring within 7 days`}
          />
          <StatCard
            label="Churned This Month"
            value={expiredOnes.length}
            icon={<TrendingUp className="w-4 h-4" />}
            trendLabel={`${pausedOnes.length} currently paused`}
          />
        </div>

        {/* ── Filter tabs + Search ── */}
        <KineticCard className="!p-0 overflow-hidden">
          {/* Search */}
          <div className="p-4 border-b border-[#27272a]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#71717a]" />
              <input
                type="text"
                placeholder="Search by name or email…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-[#27272a] text-[#f4f4f5] placeholder-[#52525b] border border-[#3f3f46] focus:border-[#D1FF26] rounded-xl pl-9 pr-4 py-2.5 text-sm outline-none transition-colors"
              />
            </div>
          </div>

          {/* Tabs */}
          <div className="flex items-center gap-1 px-4 py-3 overflow-x-auto border-b border-[#27272a]">
            {TABS.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors shrink-0',
                  activeTab === tab.key
                    ? 'bg-[#D1FF26] text-black'
                    : 'text-[#71717a] hover:text-[#f4f4f5] hover:bg-[#27272a]'
                )}
              >
                {tab.label}
                <span
                  className={cn(
                    'text-xs font-bold px-1.5 py-0.5 rounded-full',
                    activeTab === tab.key ? 'bg-black/20 text-black' : 'bg-[#27272a] text-[#71717a]'
                  )}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            {filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <Users className="w-10 h-10 text-[#3f3f46] mb-3" />
                <p className="text-sm text-[#71717a]">No members found</p>
                {search && (
                  <p className="text-xs text-[#52525b] mt-1">
                    Try a different search term
                  </p>
                )}
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#27272a]">
                    {['Member', 'Tier', 'Status', 'Expiry', 'Trainer', ''].map((h) => (
                      <th
                        key={h}
                        className="text-left text-xs font-semibold text-[#71717a] uppercase tracking-wide px-4 py-3 whitespace-nowrap"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((member) => (
                    <tr
                      key={member.id}
                      onClick={() => setSelectedMember(member)}
                      className="border-b border-[#27272a] hover:bg-[#1c1c1f] transition-colors cursor-pointer"
                    >
                      {/* Member */}
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div>
                          <p className="font-medium text-[#f4f4f5]">{member.name}</p>
                          <p className="text-xs text-[#71717a]">{member.email}</p>
                        </div>
                      </td>

                      {/* Tier */}
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={cn(
                            'text-xs font-bold px-2.5 py-1 rounded-full uppercase tracking-wide',
                            TIER_BADGE[member.membershipTier]
                          )}
                        >
                          {TIER_LABEL[member.membershipTier]}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={cn(
                            'text-xs font-semibold px-2.5 py-1 rounded-full',
                            STATUS_BADGE[member.status]
                          )}
                        >
                          {STATUS_LABEL[member.status]}
                        </span>
                      </td>

                      {/* Expiry */}
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="text-[#f4f4f5]">{formatDate(member.expiryMs)}</p>
                        {member.status === 'expiring_soon' && (
                          <p className="text-xs text-amber-400">
                            {Math.max(0, Math.ceil((member.expiryMs - Date.now()) / 86400000))}d left
                          </p>
                        )}
                        {member.status === 'paused' && member.pausedUntilMs && (
                          <p className="text-xs text-blue-400">
                            Until {formatDate(member.pausedUntilMs)}
                          </p>
                        )}
                      </td>

                      {/* Trainer */}
                      <td className="px-4 py-3 whitespace-nowrap">
                        {member.trainerName ? (
                          <p className="text-[#f4f4f5]">{member.trainerName}</p>
                        ) : (
                          <p className="text-[#52525b] text-xs italic">Unassigned</p>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3 whitespace-nowrap text-right">
                        {user?.gymId && (
                          <RowActions
                            member={member}
                            gymId={user.gymId}
                            onAction={() => {/* real-time via onSnapshot */}}
                          />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Footer */}
          {filtered.length > 0 && (
            <div className="px-4 py-3 border-t border-[#27272a] text-xs text-[#71717a]">
              Showing {filtered.length} of {members.length} members
            </div>
          )}
        </KineticCard>

      </div>
    </div>
  )
}
