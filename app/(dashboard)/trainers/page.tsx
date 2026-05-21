'use client'

import React, { useState, useEffect, useCallback, useMemo } from 'react'
import {
  Star,
  Users,
  UserCheck,
  TrendingUp,
  ChevronDown,
  ChevronUp,
  Loader2,
  AlertCircle,
  UserPlus,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Clock,
  Trash2,
} from 'lucide-react'
import { useAuth } from '@/components/AuthProvider'
import {
  subscribeToTrainers,
  subscribeToMembers,
  updateMember,
  deleteTrainer,
} from '@/lib/firestore'
import { KineticCard } from '@/components/KineticCard'
import { StatCard } from '@/components/StatCard'
import { AddTrainerDialog } from '@/components/AddTrainerDialog'
import { cn, formatDate } from '@/lib/utils'
import type { Trainer, Member } from '@/types'

// ─── Constants ─────────────────────────────────────────────────────────────────

const MAX_CLIENTS = 20

// ─── Helpers ───────────────────────────────────────────────────────────────────

function workloadColor(count: number): string {
  if (count <= 10) return 'bg-emerald-500'
  if (count <= 15) return 'bg-amber-500'
  return 'bg-red-500'
}

function workloadTextColor(count: number): string {
  if (count <= 10) return 'text-emerald-400'
  if (count <= 15) return 'text-amber-400'
  return 'text-red-400'
}

function workloadLabel(count: number): string {
  if (count <= 10) return 'Available'
  if (count <= 15) return 'Busy'
  return 'Overloaded'
}

function renderStars(rating: number) {
  const full = Math.floor(rating)
  const half = rating - full >= 0.5
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          className={cn(
            'w-3.5 h-3.5',
            i < full
              ? 'fill-[#D1FF26] text-[#D1FF26]'
              : i === full && half
              ? 'fill-[#D1FF26]/50 text-[#D1FF26]'
              : 'fill-[#27272a] text-[#3f3f46]'
          )}
        />
      ))}
    </div>
  )
}

// ─── Sort Types ────────────────────────────────────────────────────────────────

type SortKey = 'name' | 'clients' | 'rating' | 'retentionRate'
type SortDir = 'asc' | 'desc'

// ─── Trainer Card ──────────────────────────────────────────────────────────────

interface TrainerCardProps {
  trainer: Trainer
  clients: Member[]
  unassignedMembers: Member[]
  gymId: string
  onAssigned: () => void
  onDelete: (trainerId: string) => void
}

function TrainerCard({ trainer, clients, unassignedMembers, gymId, onAssigned, onDelete }: TrainerCardProps) {
  const [expanded, setExpanded] = useState(false)
  const [selectedMemberId, setSelectedMemberId] = useState('')
  const [assigning, setAssigning] = useState(false)
  const [assignError, setAssignError] = useState<string | null>(null)

  const clientCount = clients.length
  const pct = Math.min((clientCount / MAX_CLIENTS) * 100, 100)

  async function handleAssign() {
    if (!selectedMemberId) return
    setAssigning(true)
    setAssignError(null)
    try {
      await updateMember(gymId, selectedMemberId, {
        trainerId: trainer.id,
        trainerName: trainer.name,
      })
      setSelectedMemberId('')
      onAssigned()
    } catch {
      setAssignError('Failed to assign client. Please try again.')
    } finally {
      setAssigning(false)
    }
  }

  return (
    <KineticCard className="flex flex-col gap-4">
      {/* Header row */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-full bg-[#D1FF26]/10 border border-[#D1FF26]/20 flex items-center justify-center shrink-0">
            <span className="text-[#D1FF26] font-bold text-sm">
              {(trainer.name || '?').charAt(0).toUpperCase()}
            </span>
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-[#f4f4f5] truncate">{trainer.name}</p>
            <p className="text-xs text-[#71717a] truncate">{trainer.email}</p>
          </div>
        </div>

        {/* Retention badge + delete */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="px-2.5 py-1 rounded-full bg-emerald-950 text-emerald-400 text-xs font-semibold whitespace-nowrap">
            {trainer.retentionRate.toFixed(0)}% Retained
          </div>
          <button
            onClick={() => { if (confirm(`Remove ${trainer.name}?`)) onDelete(trainer.id) }}
            aria-label={`Remove trainer ${trainer.name}`}
            className="p-1.5 rounded-lg hover:bg-red-950 text-[#52525b] hover:text-red-400 focus-visible:ring-2 focus-visible:ring-red-400 focus-visible:outline-none transition-colors"
            title="Remove trainer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Specialization chips */}
      {trainer.specialization.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {trainer.specialization.map((spec) => (
            <span
              key={spec}
              className="px-2 py-0.5 rounded-md bg-[#27272a] text-[#a1a1aa] text-xs border border-[#3f3f46]"
            >
              {spec}
            </span>
          ))}
        </div>
      )}

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-2">
        <div className="flex flex-col items-center p-2 rounded-lg bg-[#27272a]">
          <div className="flex items-center gap-1 mb-0.5">
            {renderStars(trainer.rating)}
          </div>
          <p className="text-xs text-[#71717a]">{trainer.rating.toFixed(1)} rating</p>
        </div>
        <div className="flex flex-col items-center p-2 rounded-lg bg-[#27272a]">
          <p className={cn('text-base font-bold', workloadTextColor(clientCount))}>
            {clientCount}
          </p>
          <p className="text-xs text-[#71717a]">Clients</p>
        </div>
        <div className="flex flex-col items-center p-2 rounded-lg bg-[#27272a]">
          <p className="text-base font-bold text-[#f4f4f5]">
            {trainer.lastLoginMs ? formatDate(trainer.lastLoginMs) : '—'}
          </p>
          <p className="text-xs text-[#71717a]">Last login</p>
        </div>
      </div>

      {/* Workload bar */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <p className="text-xs text-[#71717a]">Workload</p>
          <span className={cn('text-xs font-medium', workloadTextColor(clientCount))}>
            {workloadLabel(clientCount)} · {clientCount}/{MAX_CLIENTS}
          </span>
        </div>
        <div className="h-1.5 w-full bg-[#27272a] rounded-full overflow-hidden">
          <div
            className={cn('h-full rounded-full transition-all duration-700', workloadColor(clientCount))}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Assign Client */}
      <div className="space-y-2">
        <div className="flex gap-2">
          <select
            value={selectedMemberId}
            onChange={(e) => setSelectedMemberId(e.target.value)}
            className={cn(
              'flex-1 bg-[#27272a] border border-[#3f3f46] rounded-lg px-3 py-2 text-sm',
              'text-[#f4f4f5] focus:outline-none focus:ring-2 focus:ring-[#D1FF26]/40',
              'focus:border-[#D1FF26]/60 transition-colors'
            )}
            disabled={assigning}
          >
            <option value="">Assign new client…</option>
            {unassignedMembers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.membershipTier})
              </option>
            ))}
          </select>
          <button
            onClick={handleAssign}
            disabled={!selectedMemberId || assigning}
            className={cn(
              'px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5',
              'bg-[#D1FF26] text-black hover:bg-[#c8f520]',
              'disabled:opacity-40 disabled:cursor-not-allowed'
            )}
          >
            {assigning ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <UserPlus className="w-4 h-4" />
            )}
            Assign
          </button>
        </div>
        {assignError && (
          <p className="text-xs text-red-400 flex items-center gap-1">
            <AlertCircle className="w-3.5 h-3.5" />
            {assignError}
          </p>
        )}
      </div>

      {/* View Clients toggle */}
      <button
        onClick={() => setExpanded((v) => !v)}
        className="flex items-center justify-between w-full text-sm text-[#71717a] hover:text-[#f4f4f5] transition-colors py-0.5"
      >
        <span>View Clients ({clientCount})</span>
        {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
      </button>

      {/* Client list */}
      {expanded && (
        <div className="border-t border-[#27272a] pt-3 space-y-2">
          {clients.length === 0 ? (
            <p className="text-xs text-[#52525b] text-center py-2">No clients assigned yet</p>
          ) : (
            clients.map((client) => (
              <div
                key={client.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#27272a]"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#f4f4f5] truncate">{client.name}</p>
                  <p className="text-xs text-[#71717a] truncate">{client.email}</p>
                </div>
                <span
                  className={cn(
                    'shrink-0 px-2 py-0.5 rounded-full text-xs font-medium capitalize',
                    client.membershipTier === 'elite'
                      ? 'bg-purple-950 text-purple-400'
                      : client.membershipTier === 'premium'
                      ? 'bg-blue-950 text-blue-400'
                      : 'bg-[#3f3f46] text-[#a1a1aa]'
                  )}
                >
                  {client.membershipTier}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </KineticCard>
  )
}

// ─── Performance Table ─────────────────────────────────────────────────────────

interface PerformanceTableProps {
  trainers: Trainer[]
  members: Member[]
}

function PerformanceTable({ trainers, members }: PerformanceTableProps) {
  const [sortKey, setSortKey] = useState<SortKey>('rating')
  const [sortDir, setSortDir] = useState<SortDir>('desc')

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDir('desc')
    }
  }

  // Pre-compute client counts in O(members) instead of O(members) per sort comparison
  const clientCountMap = useMemo(() => {
    const map = new Map<string, number>()
    members.forEach(m => { if (m.trainerId) map.set(m.trainerId, (map.get(m.trainerId) ?? 0) + 1) })
    return map
  }, [members])

  const sorted = [...trainers].sort((a, b) => {
    const clientsA = clientCountMap.get(a.id) ?? 0
    const clientsB = clientCountMap.get(b.id) ?? 0

    let diff = 0
    if (sortKey === 'name') diff = a.name.localeCompare(b.name)
    else if (sortKey === 'clients') diff = clientsA - clientsB
    else if (sortKey === 'rating') diff = a.rating - b.rating
    else if (sortKey === 'retentionRate') diff = a.retentionRate - b.retentionRate

    return sortDir === 'asc' ? diff : -diff
  })

  function SortIcon({ col }: { col: SortKey }) {
    if (sortKey !== col) return <ArrowUpDown className="w-3.5 h-3.5 text-[#52525b]" />
    if (sortDir === 'asc') return <ArrowUp className="w-3.5 h-3.5 text-[#D1FF26]" />
    return <ArrowDown className="w-3.5 h-3.5 text-[#D1FF26]" />
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-[#27272a]">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-[#27272a] bg-[#18181b]">
            {(
              [
                { key: 'name' as SortKey, label: 'Trainer' },
                { key: 'clients' as SortKey, label: 'Clients' },
                { key: 'rating' as SortKey, label: 'Rating' },
                { key: 'retentionRate' as SortKey, label: 'Retention' },
              ] as { key: SortKey; label: string }[]
            ).map(({ key, label }) => (
              <th
                key={key}
                onClick={() => toggleSort(key)}
                className="text-left px-4 py-3 text-xs font-medium text-[#71717a] cursor-pointer hover:text-[#f4f4f5] transition-colors select-none"
              >
                <div className="flex items-center gap-1.5">
                  {label}
                  <SortIcon col={key} />
                </div>
              </th>
            ))}
            <th className="text-left px-4 py-3 text-xs font-medium text-[#71717a]">
              Avg Consistency
            </th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((trainer, idx) => {
            const clientCount = members.filter((m) => m.trainerId === trainer.id).length
            return (
              <tr
                key={trainer.id}
                className={cn(
                  'border-b border-[#27272a] last:border-0',
                  idx % 2 === 0 ? 'bg-[#18181b]' : 'bg-[#1c1c1f]',
                  'hover:bg-[#27272a]/50 transition-colors'
                )}
              >
                <td className="px-4 py-3">
                  <div>
                    <p className="font-medium text-[#f4f4f5]">{trainer.name}</p>
                    <p className="text-xs text-[#71717a]">{trainer.specialization.join(', ') || '—'}</p>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <span className={cn('font-semibold', workloadTextColor(clientCount))}>
                    {clientCount}
                  </span>
                  <span className="text-[#52525b]">/{MAX_CLIENTS}</span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-[#f4f4f5]">{trainer.rating.toFixed(1)}</span>
                    <Star className="w-3.5 h-3.5 fill-[#D1FF26] text-[#D1FF26]" />
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 w-16 bg-[#27272a] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 rounded-full"
                        style={{ width: `${trainer.retentionRate}%` }}
                      />
                    </div>
                    <span className="text-[#a1a1aa] text-xs">{trainer.retentionRate.toFixed(0)}%</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-[#52525b] text-xs italic">—</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {sorted.length === 0 && (
        <div className="text-center py-10 text-[#52525b] text-sm">No trainers found</div>
      )}
    </div>
  )
}

// ─── Loading Skeleton ──────────────────────────────────────────────────────────

function Skeleton({ className }: { className?: string }) {
  return <div className={cn('rounded-lg bg-[#27272a] animate-pulse', className)} />
}

function TrainersPageSkeleton() {
  return (
    <div className="p-6 space-y-8">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
      <Skeleton className="h-36" />
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-72" />
        ))}
      </div>
    </div>
  )
}

// ─── Page ──────────────────────────────────────────────────────────────────────

export default function TrainersPage() {
  const { user } = useAuth()
  const [trainers, setTrainers] = useState<Trainer[]>([])
  const [members, setMembers] = useState<Member[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showAddDialog, setShowAddDialog] = useState(false)

  useEffect(() => {
    if (!user?.gymId) return

    const gymId = user.gymId
    let membersReady = false
    let trainersReady = false

    function checkReady() {
      if (membersReady && trainersReady) setIsLoading(false)
    }

    const unsubTrainers = subscribeToTrainers(gymId, (data) => {
      setTrainers(data)
      trainersReady = true
      checkReady()
    })

    const unsubMembers = subscribeToMembers(gymId, (data) => {
      setMembers(data)
      membersReady = true
      checkReady()
    })

    return () => {
      unsubTrainers()
      unsubMembers()
    }
  }, [user?.gymId])

  const handleAssigned = useCallback(() => {
    // Members state will update via onSnapshot — no extra action needed
  }, [])

  if (!user?.gymId) return null

  if (isLoading) return <TrainersPageSkeleton />

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3 text-center">
        <AlertCircle className="w-10 h-10 text-red-400" />
        <p className="text-[#f4f4f5] font-medium">Failed to load trainers</p>
        <p className="text-sm text-[#71717a]">{error}</p>
      </div>
    )
  }

  // ── Derived stats ─────────────────────────────────────────────────────────────

  const totalClients = trainers.reduce((sum, t) => sum + (t.clientIds?.length ?? 0), 0)
  const avgClientLoad = trainers.length > 0 ? totalClients / trainers.length : 0
  const avgRating =
    trainers.length > 0
      ? trainers.reduce((sum, t) => sum + t.rating, 0) / trainers.length
      : 0

  const unassignedMembers = members.filter((m) => !m.trainerId)

  return (
    <div className="p-4 md:p-6 space-y-8 min-h-screen">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black italic text-[#f4f4f5] tracking-tight">Trainers</h1>
          <p className="text-sm text-[#71717a] mt-1">
            {trainers.length} trainer{trainers.length !== 1 ? 's' : ''} · {totalClients} total clients
          </p>
        </div>
        <button
          onClick={() => setShowAddDialog(true)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-[#D1FF26] text-black hover:bg-[#c5f020] transition-colors"
        >
          <UserPlus className="w-4 h-4" />
          Add Trainer
        </button>
      </div>

      <AddTrainerDialog
        open={showAddDialog}
        onClose={() => setShowAddDialog(false)}
        gymId={user.gymId}
      />

      {/* Stats row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          label="Total Trainers"
          value={trainers.length}
          icon={<UserCheck className="w-4 h-4" />}
        />
        <StatCard
          label="Total Clients"
          value={totalClients}
          icon={<Users className="w-4 h-4" />}
        />
        <StatCard
          label="Avg Client Load"
          value={avgClientLoad.toFixed(1)}
          icon={<TrendingUp className="w-4 h-4" />}
          trendLabel={`of ${MAX_CLIENTS} max per trainer`}
        />
        <StatCard
          label="Avg Rating"
          value={avgRating.toFixed(1)}
          icon={<Star className="w-4 h-4" />}
          suffix=" / 5"
          highlight={avgRating >= 4}
        />
      </div>

      {/* Workload Balance */}
      <KineticCard>
        <h2 className="text-sm font-semibold text-[#f4f4f5] mb-4">Workload Balance</h2>
        {trainers.length === 0 ? (
          <p className="text-sm text-[#52525b] text-center py-4">No trainers yet</p>
        ) : (
          <div className="space-y-3">
            {trainers.map((trainer) => {
              const count = members.filter((m) => m.trainerId === trainer.id).length
              const pct = Math.min((count / MAX_CLIENTS) * 100, 100)
              return (
                <div key={trainer.id} className="flex items-center gap-3">
                  <p className="w-32 text-sm text-[#a1a1aa] truncate shrink-0">{trainer.name}</p>
                  <div className="flex-1 h-2 bg-[#27272a] rounded-full overflow-hidden">
                    <div
                      className={cn('h-full rounded-full transition-all duration-700', workloadColor(count))}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className={cn('w-14 text-right text-xs font-medium shrink-0', workloadTextColor(count))}>
                    {count}/{MAX_CLIENTS}
                  </span>
                  <span
                    className={cn(
                      'hidden sm:block w-20 text-right text-xs shrink-0',
                      workloadTextColor(count)
                    )}
                  >
                    {workloadLabel(count)}
                  </span>
                </div>
              )
            })}
          </div>
        )}

        {/* Legend */}
        <div className="flex items-center gap-4 mt-4 pt-3 border-t border-[#27272a]">
          {[
            { color: 'bg-emerald-500', label: '≤10 Available' },
            { color: 'bg-amber-500', label: '11–15 Busy' },
            { color: 'bg-red-500', label: '>15 Overloaded' },
          ].map(({ color, label }) => (
            <div key={label} className="flex items-center gap-1.5">
              <div className={cn('w-2.5 h-2.5 rounded-full', color)} />
              <span className="text-xs text-[#71717a]">{label}</span>
            </div>
          ))}
        </div>
      </KineticCard>

      {/* Trainer Cards */}
      <div>
        <h2 className="text-sm font-semibold text-[#f4f4f5] mb-4">All Trainers</h2>
        {trainers.length === 0 ? (
          <KineticCard className="text-center py-10">
            <UserCheck className="w-8 h-8 text-[#3f3f46] mx-auto mb-2" />
            <p className="text-[#71717a] text-sm">No trainers found. Add trainers to get started.</p>
          </KineticCard>
        ) : (
          <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
            {trainers.map((trainer) => {
              const trainerClients = members.filter((m) => m.trainerId === trainer.id)
              return (
                <TrainerCard
                  key={trainer.id}
                  trainer={trainer}
                  clients={trainerClients}
                  unassignedMembers={unassignedMembers}
                  gymId={user.gymId}
                  onAssigned={handleAssigned}
                  onDelete={(id) => deleteTrainer(user.gymId, id)}
                />
              )
            })}
          </div>
        )}
      </div>

      {/* Performance Table */}
      <div>
        <h2 className="text-sm font-semibold text-[#f4f4f5] mb-4">Performance Overview</h2>
        <PerformanceTable trainers={trainers} members={members} />
      </div>
    </div>
  )
}
