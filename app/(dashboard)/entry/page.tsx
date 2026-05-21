'use client'

import React, { useEffect, useState, useMemo } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Plus, X, Loader2, AlertCircle, Search, QrCode, Fingerprint, User, Users } from 'lucide-react'
import { useAuth } from '@/components/AuthProvider'
import { KineticCard } from '@/components/KineticCard'
import { StatCard } from '@/components/StatCard'
import { subscribeToTodayAttendance, addManualEntry, subscribeToMembers } from '@/lib/firestore'
import { formatTime, formatDate, cn } from '@/lib/utils'
import type { AttendanceEntry, Member } from '@/types'

// ─── Constants ────────────────────────────────────────────────────────────────

type EntryMethod = AttendanceEntry['method']

const METHOD_CONFIG: Record<EntryMethod, { label: string; icon: React.ElementType; color: string }> = {
  qr: { label: 'QR', icon: QrCode, color: 'bg-blue-950 text-blue-400' },
  biometric: { label: 'Biometric', icon: Fingerprint, color: 'bg-purple-950 text-purple-400' },
  manual: { label: 'Manual', icon: User, color: 'bg-[#27272a] text-[#71717a]' },
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function EntryPage() {
  const { user } = useAuth()
  const [entries, setEntries] = useState<AttendanceEntry[]>([])
  const [members, setMembers] = useState<Member[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [selectedMember, setSelectedMember] = useState<Member | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!user?.gymId) return

    let entriesLoaded = false
    let membersLoaded = false
    const checkLoaded = () => {
      if (entriesLoaded && membersLoaded) setLoading(false)
    }

    const unsubEntries = subscribeToTodayAttendance(user.gymId, (data) => {
      setEntries(data)
      entriesLoaded = true
      checkLoaded()
    })

    const unsubMembers = subscribeToMembers(user.gymId, (data) => {
      setMembers(data)
      membersLoaded = true
      checkLoaded()
    })

    return () => {
      unsubEntries()
      unsubMembers()
    }
  }, [user?.gymId])

  const checkedInUserIds = useMemo(() => new Set(entries.map((e) => e.userId)), [entries])

  const absentMembers = useMemo(
    () => members.filter((m) => m.status === 'active' && !checkedInUserIds.has(m.userId)),
    [members, checkedInUserIds]
  )

  const filteredSearchResults = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return []
    return members
      .filter((m) => m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q))
      .slice(0, 8)
  }, [search, members])

  function openDialog() {
    setDialogOpen(true)
    setSearch('')
    setSelectedMember(null)
  }

  async function handleManualEntry() {
    if (!user?.gymId || !selectedMember) return
    setSubmitting(true)
    try {
      await addManualEntry(user.gymId, {
        userId: selectedMember.userId,
        userName: selectedMember.name,
        entryTime: Date.now(),
        method: 'manual',
      })
      setDialogOpen(false)
      setSearch('')
      setSelectedMember(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add entry')
    } finally {
      setSubmitting(false)
    }
  }

  // ─── Loading skeleton ─────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="p-6 space-y-6">
        <div className="h-8 w-40 bg-[#27272a] animate-pulse rounded-lg" />
        <div className="grid grid-cols-2 gap-4">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="h-24 bg-[#18181b] animate-pulse rounded-2xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="h-96 bg-[#18181b] animate-pulse rounded-2xl" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 space-y-6 min-h-screen">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black italic text-[#f4f4f5]">Gym Entry</h1>
          <p className="text-sm text-[#71717a] mt-0.5">
            {new Date().toLocaleDateString('en-IN', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
            })}
          </p>
        </div>
        <button
          onClick={openDialog}
          className="flex items-center gap-2 px-4 py-2.5 bg-[#D1FF26] text-black font-semibold rounded-xl text-sm hover:bg-[#c5f020] transition-colors"
        >
          <Plus className="w-4 h-4" />
          Manual Entry
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-center gap-2 p-3 bg-red-950 border border-red-800 rounded-xl text-red-400 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span className="flex-1">{error}</span>
          <button onClick={() => setError(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4">
        <StatCard label="Members In Today" value={entries.length} highlight />
        <StatCard label="Peak Hour" value={entries.length > 0 ? (() => {
          const hours: Record<number, number> = {}
          entries.forEach(e => { const h = new Date(e.entryTime).getHours(); hours[h] = (hours[h] || 0) + 1 })
          const peak = Object.entries(hours).sort(([,a],[,b]) => b - a)[0]
          if (!peak) return 'N/A'
          const h = parseInt(peak[0])
          return `${h % 12 || 12}${h >= 12 ? 'PM' : 'AM'}`
        })() : 'N/A'} />
      </div>

      {/* AI Scanner Placeholder */}
      <KineticCard>
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <div className="flex-1">
            <h2 className="text-base font-bold text-[#f4f4f5]">AI Face / QR Scanner</h2>
            <p className="text-sm text-[#71717a] mt-1">Automatically identify members using facial recognition or QR code scan.</p>
          </div>
          <button
            disabled
            className="flex items-center gap-2 px-5 py-3 bg-[#27272a] border border-[#3f3f46] text-[#71717a] font-semibold rounded-xl text-sm cursor-not-allowed"
          >
            <QrCode className="w-5 h-5" />
            Scan Face / QR
            <span className="text-[10px] bg-[#D1FF26]/10 text-[#D1FF26] px-1.5 py-0.5 rounded-full ml-1">Soon</span>
          </button>
        </div>
      </KineticCard>

      {/* Today's Log + Absent list */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Attendance Log */}
        <KineticCard>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#f4f4f5]">Today's Attendance</h2>
            <span className="text-xs text-[#71717a]">newest first</span>
          </div>
          {entries.length === 0 ? (
            <div className="text-center py-12 text-[#71717a]">
              <Users className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p className="text-sm">No entries yet today</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
              {entries.map((entry) => {
                const config = METHOD_CONFIG[entry.method]
                const Icon = config.icon
                return (
                  <div
                    key={entry.id}
                    className="flex items-center gap-3 p-3 bg-[#27272a] rounded-xl"
                  >
                    <div className="w-9 h-9 rounded-full bg-[#18181b] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4 text-[#71717a]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[#f4f4f5] truncate">
                        {entry.userName}
                      </p>
                      <p className="text-xs text-[#71717a]">{formatTime(entry.entryTime)}</p>
                    </div>
                    <span
                      className={cn(
                        'text-[10px] font-medium px-2 py-0.5 rounded-full shrink-0',
                        config.color
                      )}
                    >
                      {config.label}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </KineticCard>

        {/* Absent Today */}
        <KineticCard>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#f4f4f5]">Absent Today</h2>
            <span className="text-xs text-[#71717a]">active members</span>
          </div>
          {absentMembers.length === 0 ? (
            <div className="text-center py-12 text-[#71717a]">
              <p className="text-2xl mb-2">🎉</p>
              <p className="text-sm">All active members have checked in!</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
              {absentMembers.map((member) => (
                <div
                  key={member.id}
                  className="flex items-center gap-3 p-3 bg-[#27272a] rounded-xl"
                >
                  <div className="w-9 h-9 rounded-full bg-[#18181b] flex items-center justify-center shrink-0 text-sm font-bold text-[#71717a]">
                    {(member.name || '?').charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[#f4f4f5] truncate">{member.name}</p>
                    <p className="text-xs text-[#71717a]">
                      Last visit: {formatDate(member.lastVisitMs)}
                    </p>
                  </div>
                  <span
                    className={cn(
                      'text-[10px] font-medium px-2 py-0.5 rounded-full capitalize shrink-0',
                      member.membershipTier === 'elite'
                        ? 'bg-[#D1FF26]/10 text-[#D1FF26]'
                        : member.membershipTier === 'premium'
                          ? 'bg-blue-950 text-blue-400'
                          : 'bg-[#27272a] text-[#71717a]'
                    )}
                  >
                    {member.membershipTier}
                  </span>
                </div>
              ))}
            </div>
          )}
        </KineticCard>
      </div>

      {/* Manual Entry Dialog */}
      <Dialog.Root open={dialogOpen} onOpenChange={setDialogOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/70 z-50 backdrop-blur-sm" />
          <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-full max-w-md bg-[#18181b] border border-[#27272a] rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <Dialog.Title className="text-lg font-bold text-[#f4f4f5]">Manual Entry</Dialog.Title>
              <Dialog.Close className="text-[#71717a] hover:text-[#f4f4f5] transition-colors p-1 rounded-lg hover:bg-[#27272a]">
                <X className="w-5 h-5" />
              </Dialog.Close>
            </div>

            {/* Search input */}
            <div className="relative mb-2">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#52525b] pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setSelectedMember(null)
                }}
                placeholder="Search member by name or email…"
                className="w-full bg-[#27272a] border border-[#3f3f46] rounded-xl pl-10 pr-3 py-2.5 text-sm text-[#f4f4f5] placeholder:text-[#52525b] focus:outline-none focus:border-[#D1FF26] transition-colors"
                autoFocus
              />
            </div>

            {/* Search results dropdown */}
            {filteredSearchResults.length > 0 && !selectedMember && (
              <div className="bg-[#27272a] border border-[#3f3f46] rounded-xl overflow-hidden mb-4 max-h-56 overflow-y-auto">
                {filteredSearchResults.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setSelectedMember(m)
                      setSearch(m.name)
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-[#3f3f46] transition-colors"
                  >
                    <div className="w-8 h-8 rounded-full bg-[#18181b] flex items-center justify-center text-xs font-bold text-[#71717a] shrink-0">
                      {(m.name || '?').charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[#f4f4f5] truncate">{m.name}</p>
                      <p className="text-xs text-[#71717a] truncate">{m.email}</p>
                    </div>
                    <span
                      className={cn(
                        'text-[10px] font-medium px-2 py-0.5 rounded-full capitalize shrink-0',
                        m.membershipTier === 'elite'
                          ? 'bg-[#D1FF26]/10 text-[#D1FF26]'
                          : m.membershipTier === 'premium'
                            ? 'bg-blue-950 text-blue-400'
                            : 'bg-[#27272a] text-[#71717a]'
                      )}
                    >
                      {m.membershipTier}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {/* Selected member preview */}
            {selectedMember && (
              <div className="flex items-center gap-3 p-3 bg-[#D1FF26]/5 border border-[#D1FF26]/20 rounded-xl mb-4">
                <div className="w-9 h-9 rounded-full bg-[#D1FF26]/10 flex items-center justify-center text-sm font-bold text-[#D1FF26] shrink-0">
                  {(selectedMember.name || '?').charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-[#f4f4f5]">{selectedMember.name}</p>
                  <p className="text-xs text-[#71717a]">{selectedMember.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMember(null)
                    setSearch('')
                  }}
                  className="text-[#71717a] hover:text-[#f4f4f5] transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Empty search hint */}
            {search.trim() && filteredSearchResults.length === 0 && !selectedMember && (
              <p className="text-xs text-[#71717a] mb-4 px-1">No members found for "{search}"</p>
            )}

            <div className="flex gap-3">
              <Dialog.Close
                type="button"
                className="flex-1 py-2.5 bg-[#27272a] text-[#f4f4f5] font-medium rounded-xl text-sm hover:bg-[#3f3f46] transition-colors"
              >
                Cancel
              </Dialog.Close>
              <button
                type="button"
                onClick={handleManualEntry}
                disabled={!selectedMember || submitting}
                className="flex-1 py-2.5 bg-[#D1FF26] text-black font-semibold rounded-xl text-sm hover:bg-[#c5f020] disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                Log Entry
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}
