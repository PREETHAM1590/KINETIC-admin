'use client'

import React, { useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import * as Label from '@radix-ui/react-label'
import { X, Loader2, CheckCircle2, Mail } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getFunctions, httpsCallable } from 'firebase/functions'
import app from '@/lib/firebase'
import type { MembershipTier } from '@/types'

interface AddMemberDialogProps {
  open: boolean
  onClose: () => void
  gymId: string
}

const labelCls = 'block text-sm font-medium text-[#a1a1aa] mb-1.5'
const inputCls = cn(
  'w-full bg-[#27272a] text-[#f4f4f5] border border-[#3f3f46] rounded-xl px-3 py-2.5 text-sm',
  'placeholder-[#52525b] outline-none transition-colors',
  'focus:border-[#D1FF26] focus:ring-2 focus:ring-[#D1FF26]/20'
)

interface OnboardResult {
  success: boolean
  uid: string
  message: string
}

export function AddMemberDialog({ open, onClose, gymId }: AddMemberDialogProps) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [tier, setTier] = useState<MembershipTier>('basic')
  const [billing, setBilling] = useState<'monthly' | 'annual'>('monthly')
  const [price, setPrice] = useState('')

  function reset() {
    setName('')
    setEmail('')
    setPhone('')
    setTier('basic')
    setBilling('monthly')
    setPrice('')
    setError(null)
    setSuccessMsg(null)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim() || !email.trim()) {
      setError('Name and email are required.')
      return
    }

    setSaving(true)
    setError(null)
    setSuccessMsg(null)

    try {
      const functions = getFunctions(app, 'us-central1')
      const onboardMember = httpsCallable<Record<string, unknown>, OnboardResult>(functions, 'onboardMember')

      const result = await onboardMember({
        gymId,
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        membershipTier: tier,
        billingPeriod: billing,
        price: Number(price) || 0,
      })

      setSuccessMsg(result.data.message)
      setTimeout(() => {
        reset()
        onClose()
      }, 2500)
    } catch (err: unknown) {
      const e = err as { code?: string; message?: string }
      if (e.code === 'functions/already-exists') {
        setError('A user with this email already exists.')
      } else {
        setError(e.message || 'Failed to add member. Please try again.')
      }
      console.error(err)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={(o) => { if (!o) { reset(); onClose() } }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />

        <Dialog.Content
          className={cn(
            'fixed z-50 left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2',
            'w-full max-w-lg max-h-[90vh] overflow-y-auto',
            'bg-[#18181b] border border-[#27272a] rounded-2xl shadow-2xl',
            'data-[state=open]:animate-in data-[state=closed]:animate-out',
            'data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
            'data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95',
            'data-[state=closed]:slide-out-to-left-1/2 data-[state=open]:slide-in-from-left-1/2',
            'data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-top-[48%]'
          )}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-[#27272a]">
            <Dialog.Title className="text-lg font-bold text-[#f4f4f5]">Add Member</Dialog.Title>
            <Dialog.Close asChild>
              <button className="w-8 h-8 flex items-center justify-center rounded-lg text-[#71717a] hover:text-[#f4f4f5] hover:bg-[#27272a] transition-colors">
                <X className="w-4 h-4" />
              </button>
            </Dialog.Close>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="px-6 py-5 space-y-5">
            {/* Name */}
            <div>
              <Label.Root className={labelCls} htmlFor="member-name">Full Name *</Label.Root>
              <input id="member-name" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Rahul Sharma" />
            </div>

            {/* Email */}
            <div>
              <Label.Root className={labelCls} htmlFor="member-email">Email *</Label.Root>
              <input id="member-email" type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="e.g. rahul@example.com" />
            </div>

            {/* Phone */}
            <div>
              <Label.Root className={labelCls} htmlFor="member-phone">Phone</Label.Root>
              <input id="member-phone" type="tel" className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="e.g. +91 98765 43210" />
            </div>

            {/* Tier + Billing */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label.Root className={labelCls} htmlFor="member-tier">Membership Tier</Label.Root>
                <select id="member-tier" className={inputCls} value={tier} onChange={(e) => setTier(e.target.value as MembershipTier)}>
                  <option value="basic">Basic</option>
                  <option value="standard">Standard</option>
                  <option value="premium">Premium</option>
                  <option value="elite">Elite</option>
                </select>
              </div>
              <div>
                <Label.Root className={labelCls} htmlFor="member-billing">Billing Period</Label.Root>
                <select id="member-billing" className={inputCls} value={billing} onChange={(e) => setBilling(e.target.value as 'monthly' | 'annual')}>
                  <option value="monthly">Monthly</option>
                  <option value="annual">Annual</option>
                </select>
              </div>
            </div>

            {/* Price */}
            <div>
              <Label.Root className={labelCls} htmlFor="member-price">Price (₹)</Label.Root>
              <input id="member-price" type="number" min="0" className={inputCls} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="e.g. 2000" />
            </div>

            {/* Error */}
            {error && <p className="text-sm text-red-400">{error}</p>}

            {/* Success */}
            {successMsg && (
              <div className="flex items-start gap-3 p-3 bg-[#132a15] border border-[#22c55e]/30 rounded-xl">
                <CheckCircle2 className="w-5 h-5 text-[#22c55e] mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-sm text-[#22c55e] font-medium">{successMsg}</p>
                  <p className="text-xs text-[#a1a1aa] mt-1 flex items-center gap-1">
                    <Mail className="w-3 h-3" /> Welcome email with password setup link sent.
                  </p>
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#27272a]">
              <Dialog.Close asChild>
                <button type="button" className="px-4 py-2.5 rounded-xl text-sm font-medium text-[#a1a1aa] hover:text-[#f4f4f5] hover:bg-[#27272a] transition-colors">
                  Cancel
                </button>
              </Dialog.Close>
              <button
                type="submit"
                disabled={saving || !!successMsg}
                className={cn(
                  'px-5 py-2.5 rounded-xl text-sm font-bold transition-colors flex items-center gap-2',
                  'bg-[#D1FF26] text-black hover:bg-[#c5f020]',
                  'disabled:opacity-50 disabled:cursor-not-allowed'
                )}
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {saving ? 'Creating Account...' : 'Add Member & Send Invite'}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
