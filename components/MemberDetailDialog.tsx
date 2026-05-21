'use client'

import React from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { formatDate, cn } from '@/lib/utils'
import type { Member, MembershipTier } from '@/types'

interface MemberDetailDialogProps {
  open: boolean
  onClose: () => void
  member: Member | null
}

const TIER_BADGE: Record<MembershipTier, string> = {
  basic: 'bg-zinc-800 text-zinc-300 border border-zinc-700',
  standard: 'bg-purple-950 text-purple-300 border border-purple-800',
  premium: 'bg-blue-950 text-blue-300 border border-blue-800',
  elite: 'bg-[#D1FF26]/10 text-[#D1FF26] border border-[#D1FF26]/30',
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-[#71717a] uppercase tracking-wide mb-1">{label}</p>
      <p className="text-sm text-[#f4f4f5]">{value || '—'}</p>
    </div>
  )
}

export function MemberDetailDialog({ open, onClose, member }: MemberDetailDialogProps) {
  if (!member) return null

  const daysSinceJoin = Math.floor((Date.now() - member.joinDate) / 86_400_000)
  const attendanceEstimate = Math.max(0, Math.floor((Date.now() - member.lastVisitMs) / 86_400_000) === 0 ? daysSinceJoin : daysSinceJoin)

  return (
    <Dialog.Root open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/60 z-50" />
        <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-full max-w-md bg-[#18181b] border border-[#27272a] rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <Dialog.Title className="text-lg font-bold text-[#f4f4f5]">
              Member Details
            </Dialog.Title>
            <Dialog.Close asChild>
              <button className="p-1.5 rounded-lg hover:bg-[#27272a] text-[#71717a] hover:text-[#f4f4f5]">
                <X className="w-4 h-4" />
              </button>
            </Dialog.Close>
          </div>

          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#27272a] flex items-center justify-center text-[#f4f4f5] font-bold text-sm">
                {member.name.charAt(0).toUpperCase()}
              </div>
              <div>
                <p className="font-semibold text-[#f4f4f5]">{member.name}</p>
                <span className={cn('text-xs font-bold px-2 py-0.5 rounded-full uppercase', TIER_BADGE[member.membershipTier])}>
                  {member.membershipTier}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Field label="Email" value={member.email} />
              <Field label="Phone" value={member.phone || '—'} />
              <Field label="Tier" value={member.membershipTier} />
              <Field label="Join Date" value={formatDate(member.joinDate)} />
              <Field label="Last Visit" value={formatDate(member.lastVisitMs)} />
              <Field label="Member for" value={`${daysSinceJoin} days`} />
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
