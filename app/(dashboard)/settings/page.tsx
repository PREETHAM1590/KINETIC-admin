'use client'

import React, { useEffect, useState } from 'react'
import * as Tabs from '@radix-ui/react-tabs'
import * as Dialog from '@radix-ui/react-dialog'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  updateGymBranding,
  subscribeToMembershipTiers,
  upsertMembershipTier,
  subscribeToBranches,
  createBranch,
  updateBranchStatus,
  updateNotificationPreferences,
  subscribeToGymBranding,
  subscribeToMembers,
  getUserConsentRecord,
  getUserDeletionStatus,
  listUserDsarExports,
} from '@/lib/firestore'
import { useAuth } from '@/components/AuthProvider'
import { KineticCard } from '@/components/KineticCard'
import { cn } from '@/lib/utils'
import {
  Save,
  Plus,
  Loader2,
  AlertCircle,
  CheckCircle2,
  X,
  Palette,
  CreditCard,
  Bell,
  Building2,
  Users,
  ShieldAlert,
  Info,
} from 'lucide-react'
import type {
  GymBranding,
  MembershipTierConfig,
  Branch,
  NotificationPreferences,
  Member,
  UserConsentRecord,
  DeletionStatusRecord,
  DsarExportRecord,
} from '@/types'

// ─── Zod Schemas ──────────────────────────────────────────────────────────────

const brandingSchema = z.object({
  gymName: z.string().min(2, 'Gym name must be at least 2 characters'),
  tagline: z.string().min(1, 'Tagline is required'),
  primaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Must be a valid hex color'),
  logoUrl: z.string().url('Must be a valid URL').or(z.literal('')),
})

const tierSchema = z.object({
  id: z.string().min(1, 'ID is required'),
  name: z.string().min(1, 'Name is required'),
  price: z.number().min(0, 'Price must be 0 or more'),
  durationDays: z.number().min(1, 'Duration must be at least 1 day'),
  features: z.string().min(1, 'At least one feature is required'),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Must be a valid hex color'),
})

const branchSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  address: z.string().min(5, 'Address is required'),
  city: z.string().min(2, 'City is required'),
})

type BrandingFormData = z.infer<typeof brandingSchema>
type TierFormData = z.infer<typeof tierSchema>
type BranchFormData = z.infer<typeof branchSchema>

// ─── Input component ──────────────────────────────────────────────────────────

function Field({
  label,
  error,
  children,
}: {
  label: string
  error?: string
  children: React.ReactNode
}) {
  return (
    <div>
      <label className="text-xs font-medium text-[#71717a] block mb-1.5">{label}</label>
      {children}
      {error && <p className="text-red-400 text-xs mt-1">{error}</p>}
    </div>
  )
}

const inputCls =
  'w-full bg-[#27272a] border border-[#3f3f46] rounded-xl px-3 py-2.5 text-sm text-[#f4f4f5] placeholder:text-[#52525b] focus:outline-none focus:border-[#D1FF26] transition-colors'

// ─── Toggle component ─────────────────────────────────────────────────────────

function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!value)}
      className={cn(
        'w-11 h-6 rounded-full transition-colors relative shrink-0',
        value ? 'bg-[#D1FF26]' : 'bg-[#3f3f46]'
      )}
    >
      <span
        className={cn(
          'block w-4 h-4 rounded-full bg-white absolute top-1 transition-all',
          value ? 'left-6' : 'left-1'
        )}
      />
    </button>
  )
}

// ─── Success/Error feedback ───────────────────────────────────────────────────

function SaveFeedback({ success, error }: { success: boolean; error: string | null }) {
  if (error)
    return (
      <div className="flex items-center gap-2 text-red-400 text-sm">
        <AlertCircle className="w-4 h-4" />
        {error}
      </div>
    )
  if (success)
    return (
      <div className="flex items-center gap-2 text-[#D1FF26] text-sm">
        <CheckCircle2 className="w-4 h-4" />
        Saved successfully
      </div>
    )
  return null
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function SettingsPage() {
  const { user } = useAuth()

  if (!user) {
    return (
      <div className="p-6 flex items-center justify-center min-h-screen">
        <Loader2 className="w-6 h-6 animate-spin text-[#D1FF26]" />
      </div>
    )
  }

  if (user.role !== 'owner') {
    return (
      <div className="p-6 flex flex-col items-center justify-center min-h-screen gap-4 text-center">
        <ShieldAlert className="w-12 h-12 text-red-400" />
        <h2 className="text-xl font-bold text-[#f4f4f5]">Owner Access Only</h2>
        <p className="text-[#71717a] text-sm max-w-xs">
          Settings are restricted to gym owners. Contact your administrator for changes.
        </p>
      </div>
    )
  }

  const TAB_ITEMS = [
    { value: 'branding', label: 'Branding', icon: Palette },
    { value: 'tiers', label: 'Tiers', icon: CreditCard },
    { value: 'notifications', label: 'Notifications', icon: Bell },
    { value: 'branches', label: 'Branches', icon: Building2 },
    { value: 'privacy', label: 'Privacy', icon: ShieldAlert },
    { value: 'admins', label: 'Admin Users', icon: Users },
  ]

  return (
    <div className="p-6 min-h-screen">
      <div className="mb-6">
        <h1 className="text-2xl font-black italic text-[#f4f4f5]">Settings</h1>
        <p className="text-sm text-[#71717a] mt-0.5">Manage your gym configuration</p>
      </div>

      <Tabs.Root defaultValue="branding">
        {/* Tab List */}
        <Tabs.List className="flex gap-1 flex-wrap bg-[#18181b] border border-[#27272a] rounded-2xl p-1 mb-6">
          {TAB_ITEMS.map(({ value, label, icon: Icon }) => (
            <Tabs.Trigger
              key={value}
              value={value}
              className={cn(
                'flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-colors',
                'text-[#71717a] hover:text-[#f4f4f5]',
                'data-[state=active]:bg-[#D1FF26] data-[state=active]:text-black'
              )}
            >
              <Icon className="w-4 h-4" />
              {label}
            </Tabs.Trigger>
          ))}
        </Tabs.List>

        {/* Content */}
        <Tabs.Content value="branding">
          <BrandingTab gymId={user.gymId} />
        </Tabs.Content>
        <Tabs.Content value="tiers">
          <TiersTab gymId={user.gymId} />
        </Tabs.Content>
        <Tabs.Content value="notifications">
          <NotificationsTab gymId={user.gymId} uid={user.uid} />
        </Tabs.Content>
        <Tabs.Content value="branches">
          <BranchesTab gymId={user.gymId} />
        </Tabs.Content>
        <Tabs.Content value="privacy">
          <PrivacyOpsTab gymId={user.gymId} />
        </Tabs.Content>
        <Tabs.Content value="admins">
          <AdminUsersTab user={user} />
        </Tabs.Content>
      </Tabs.Root>
    </div>
  )
}

// ─── Branding Tab ─────────────────────────────────────────────────────────────

function BrandingTab({ gymId }: { gymId: string }) {
  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<BrandingFormData>({
    resolver: zodResolver(brandingSchema),
    defaultValues: { gymName: '', tagline: '', primaryColor: '#D1FF26', logoUrl: '' },
  })

  useEffect(() => {
    const unsub = subscribeToGymBranding(gymId, (branding) => {
      if (branding) {
        reset({
          gymName: branding.gymName,
          tagline: branding.tagline,
          primaryColor: branding.primaryColor,
          logoUrl: branding.logoUrl,
        })
      }
    })
    return unsub
  }, [gymId, reset])

  const primaryColor = watch('primaryColor')
  const gymName = watch('gymName')

  async function onSubmit(data: BrandingFormData) {
    setSaving(true)
    setError(null)
    setSuccess(false)
    try {
      const branding: GymBranding = {
        gymName: data.gymName,
        tagline: data.tagline,
        primaryColor: data.primaryColor,
        logoUrl: data.logoUrl,
      }
      await updateGymBranding(gymId, branding)
      setSuccess(true)
      setTimeout(() => setSuccess(false), 3000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save branding')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <KineticCard>
        <h2 className="text-base font-semibold text-[#f4f4f5] mb-5">Gym Branding</h2>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Field label="Gym Name" error={errors.gymName?.message}>
            <input {...register('gymName')} placeholder="e.g. KINETIC Gym" className={inputCls} />
          </Field>

          <Field label="Tagline" error={errors.tagline?.message}>
            <input
              {...register('tagline')}
              placeholder="e.g. Train Harder, Live Better"
              className={inputCls}
            />
          </Field>

          <Field label="Primary Color" error={errors.primaryColor?.message}>
            <div className="flex gap-3">
              <input type="color" {...register('primaryColor')} className="w-12 h-10 rounded-lg border border-[#3f3f46] bg-[#27272a] cursor-pointer p-1" />
              <input
                {...register('primaryColor')}
                placeholder="#D1FF26"
                className={cn(inputCls, 'flex-1')}
              />
            </div>
          </Field>

          <Field label="Logo URL" error={errors.logoUrl?.message}>
            <input
              {...register('logoUrl')}
              placeholder="https://example.com/logo.png"
              className={inputCls}
            />
          </Field>

          <div className="flex items-center justify-between pt-2">
            <SaveFeedback success={success} error={error} />
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 px-5 py-2.5 bg-[#D1FF26] text-black font-semibold rounded-xl text-sm hover:bg-[#c5f020] disabled:opacity-50 transition-colors ml-auto"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Save
            </button>
          </div>
        </form>
      </KineticCard>

      {/* Preview */}
      <KineticCard>
        <h2 className="text-base font-semibold text-[#f4f4f5] mb-5">Brand Preview</h2>
        <div className="space-y-4">
          <div
            className="h-24 rounded-xl flex items-center justify-center"
            style={{ backgroundColor: primaryColor + '15', border: `1px solid ${primaryColor}30` }}
          >
            <div className="text-center">
              <p
                className="text-2xl font-black italic"
                style={{ color: primaryColor }}
              >
                {gymName || 'GYM NAME'}
              </p>
              <p className="text-xs mt-1" style={{ color: primaryColor + '99' }}>
                {watch('tagline') || 'Your tagline here'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div
              className="h-10 rounded-xl"
              style={{ backgroundColor: primaryColor }}
            />
            <div
              className="h-10 rounded-xl"
              style={{ backgroundColor: primaryColor + '33' }}
            />
            <div
              className="h-10 rounded-xl border"
              style={{ borderColor: primaryColor, color: primaryColor }}
            />
          </div>

          <div className="p-3 rounded-xl" style={{ backgroundColor: primaryColor + '10' }}>
            <p className="text-xs" style={{ color: primaryColor }}>
              Sample badge using brand color
            </p>
          </div>
        </div>
      </KineticCard>
    </div>
  )
}

// ─── Tiers Tab ────────────────────────────────────────────────────────────────

function TiersTab({ gymId }: { gymId: string }) {
  const [tiers, setTiers] = useState<MembershipTierConfig[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingTier, setEditingTier] = useState<MembershipTierConfig | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<TierFormData>({
    resolver: zodResolver(tierSchema),
    defaultValues: { id: '', name: '', price: 999, durationDays: 30, features: '', color: '#D1FF26' },
  })

  useEffect(() => {
    const unsub = subscribeToMembershipTiers(gymId, (data) => {
      setTiers(data)
      setLoading(false)
    })
    return unsub
  }, [gymId])

  function openAdd() {
    setEditingTier(null)
    reset({ id: '', name: '', price: 999, durationDays: 30, features: '', color: '#D1FF26' })
    setDialogOpen(true)
  }

  function openEdit(tier: MembershipTierConfig) {
    setEditingTier(tier)
    reset({
      id: tier.id,
      name: tier.name,
      price: tier.price,
      durationDays: tier.durationDays,
      features: tier.features.join(', '),
      color: tier.color,
    })
    setDialogOpen(true)
  }

  async function onSubmit(data: TierFormData) {
    setSaving(true)
    setError(null)
    try {
      const tier: MembershipTierConfig = {
        id: data.id,
        name: data.name,
        price: data.price,
        durationDays: data.durationDays,
        features: data.features.split(',').map((f) => f.trim()).filter(Boolean),
        color: data.color,
      }
      await upsertMembershipTier(gymId, tier)
      setDialogOpen(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save tier')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-40 bg-[#18181b] animate-pulse rounded-2xl" />
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-[#f4f4f5]">Membership Tiers</h2>
        <button
          onClick={openAdd}
          className="flex items-center gap-2 px-4 py-2 bg-[#D1FF26] text-black font-semibold rounded-xl text-sm hover:bg-[#c5f020] transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Tier
        </button>
      </div>

      {tiers.length === 0 ? (
        <KineticCard className="text-center py-12 text-[#71717a]">
          <CreditCard className="w-8 h-8 mx-auto mb-2 opacity-40" />
          <p className="text-sm">No tiers configured. Add your first tier.</p>
        </KineticCard>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {tiers.map((tier) => (
            <KineticCard key={tier.id} hover className="cursor-default">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <div
                    className="w-3 h-3 rounded-full mb-2"
                    style={{ backgroundColor: tier.color }}
                  />
                  <p className="font-bold text-[#f4f4f5]">{tier.name}</p>
                  <p className="text-xs text-[#71717a] capitalize">{tier.id}</p>
                </div>
                <div className="text-right">
                  <p className="text-xl font-black text-[#f4f4f5]">₹{tier.price}</p>
                  <p className="text-xs text-[#71717a]">/{tier.durationDays}d</p>
                </div>
              </div>
              <ul className="space-y-1 mb-3">
                {tier.features.slice(0, 4).map((f, i) => (
                  <li key={i} className="flex items-center gap-2 text-xs text-[#71717a]">
                    <span className="w-1 h-1 rounded-full bg-[#52525b] shrink-0" />
                    {f}
                  </li>
                ))}
                {tier.features.length > 4 && (
                  <li className="text-xs text-[#52525b]">+{tier.features.length - 4} more</li>
                )}
              </ul>
              <button
                onClick={() => openEdit(tier)}
                className="w-full py-1.5 text-xs font-medium text-[#71717a] hover:text-[#f4f4f5] hover:bg-[#27272a] rounded-lg transition-colors"
              >
                Edit Tier
              </button>
            </KineticCard>
          ))}
        </div>
      )}

      {/* Tier Dialog */}
      <Dialog.Root open={dialogOpen} onOpenChange={setDialogOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/70 z-50 backdrop-blur-sm" />
          <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-full max-w-md bg-[#18181b] border border-[#27272a] rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <Dialog.Title className="text-lg font-bold text-[#f4f4f5]">
                {editingTier ? 'Edit Tier' : 'Add Tier'}
              </Dialog.Title>
              <Dialog.Close className="text-[#71717a] hover:text-[#f4f4f5] transition-colors p-1 rounded-lg hover:bg-[#27272a]">
                <X className="w-5 h-5" />
              </Dialog.Close>
            </div>

            {error && (
              <div className="flex items-center gap-2 p-3 bg-red-950 border border-red-800 rounded-xl text-red-400 text-sm mb-4">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Field label="ID (e.g. basic)" error={errors.id?.message}>
                  <input
                    {...register('id')}
                    placeholder="basic"
                    disabled={!!editingTier}
                    className={cn(inputCls, editingTier && 'opacity-50 cursor-not-allowed')}
                  />
                </Field>
                <Field label="Name" error={errors.name?.message}>
                  <input {...register('name')} placeholder="Basic" className={inputCls} />
                </Field>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Field label="Price (₹/cycle)" error={errors.price?.message}>
                  <input
                    type="number"
                    min={0}
                    {...register('price', { valueAsNumber: true })}
                    className={inputCls}
                  />
                </Field>
                <Field label="Duration (days)" error={errors.durationDays?.message}>
                  <input
                    type="number"
                    min={1}
                    {...register('durationDays', { valueAsNumber: true })}
                    className={inputCls}
                  />
                </Field>
              </div>

              <Field label="Features (comma-separated)" error={errors.features?.message}>
                <textarea
                  {...register('features')}
                  placeholder="Gym access, Locker room, 2 group classes"
                  rows={3}
                  className={cn(inputCls, 'resize-none')}
                />
              </Field>

              <Field label="Color" error={errors.color?.message}>
                <div className="flex gap-3">
                  <input type="color" {...register('color')} className="w-12 h-10 rounded-lg border border-[#3f3f46] bg-[#27272a] cursor-pointer p-1" />
                  <input {...register('color')} placeholder="#D1FF26" className={cn(inputCls, 'flex-1')} />
                </div>
              </Field>

              <div className="flex gap-3 pt-2">
                <Dialog.Close
                  type="button"
                  className="flex-1 py-2.5 bg-[#27272a] text-[#f4f4f5] font-medium rounded-xl text-sm hover:bg-[#3f3f46] transition-colors"
                >
                  Cancel
                </Dialog.Close>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2.5 bg-[#D1FF26] text-black font-semibold rounded-xl text-sm hover:bg-[#c5f020] disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editingTier ? 'Save Changes' : 'Create Tier'}
                </button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}

// ─── Notifications Tab ────────────────────────────────────────────────────────

const DEFAULT_PREFS: NotificationPreferences = {
  memberExpiry: true,
  newBooking: true,
  pendingApproval: true,
  memberAtRisk: true,
  dailySummary: false,
}

function NotificationsTab({ gymId, uid }: { gymId: string; uid: string }) {
  const [prefs, setPrefs] = useState<NotificationPreferences>(DEFAULT_PREFS)
  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const PREF_ITEMS: { key: keyof NotificationPreferences; label: string; description: string }[] =
    [
      { key: 'memberExpiry', label: 'Member Expiry Alerts', description: 'Notify 3 days before membership expires' },
      { key: 'newBooking', label: 'New Booking Notifications', description: 'Alert when a member books a service' },
      { key: 'pendingApproval', label: 'Pending Approval Alerts', description: 'Alert for bookings awaiting approval' },
      { key: 'memberAtRisk', label: 'At-Risk Member Alerts', description: 'Alert for members with 14+ days no visit' },
      { key: 'dailySummary', label: 'Daily Summary Email', description: 'Receive a daily report every morning' },
    ]

  async function handleSave() {
    setSaving(true)
    setError(null)
    setSuccess(false)
    try {
      await updateNotificationPreferences(gymId, uid, prefs)
      setSuccess(true)
      setTimeout(() => setSuccess(false), 3000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save preferences')
    } finally {
      setSaving(false)
    }
  }

  return (
    <KineticCard className="max-w-xl">
      <h2 className="text-base font-semibold text-[#f4f4f5] mb-5">Notification Preferences</h2>
      <div className="space-y-4">
        {PREF_ITEMS.map(({ key, label, description }) => (
          <div key={key} className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-[#f4f4f5]">{label}</p>
              <p className="text-xs text-[#71717a] mt-0.5">{description}</p>
            </div>
            <Toggle
              value={prefs[key]}
              onChange={(v) => setPrefs((prev) => ({ ...prev, [key]: v }))}
            />
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between mt-6 pt-4 border-t border-[#27272a]">
        <SaveFeedback success={success} error={error} />
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 px-5 py-2.5 bg-[#D1FF26] text-black font-semibold rounded-xl text-sm hover:bg-[#c5f020] disabled:opacity-50 transition-colors ml-auto"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save Preferences
        </button>
      </div>
    </KineticCard>
  )
}

// ─── Branches Tab ─────────────────────────────────────────────────────────────

function BranchesTab({ gymId }: { gymId: string }) {
  const [branches, setBranches] = useState<Branch[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<BranchFormData>({
    resolver: zodResolver(branchSchema),
    defaultValues: { name: '', address: '', city: '' },
  })

  useEffect(() => {
    const unsub = subscribeToBranches(gymId, (data) => {
      setBranches(data)
      setLoading(false)
    })
    return unsub
  }, [gymId])

  async function onSubmit(data: BranchFormData) {
    setSaving(true)
    setError(null)
    try {
      await createBranch(gymId, { ...data, isActive: true })
      setDialogOpen(false)
      reset()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add branch')
    } finally {
      setSaving(false)
    }
  }

  async function toggleBranch(branch: Branch) {
    try {
      await updateBranchStatus(gymId, branch.id, !branch.isActive)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update branch')
    }
  }

  if (loading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-20 bg-[#18181b] animate-pulse rounded-2xl" />
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-[#f4f4f5]">Branches</h2>
        <button
          onClick={() => { setDialogOpen(true); reset() }}
          className="flex items-center gap-2 px-4 py-2 bg-[#D1FF26] text-black font-semibold rounded-xl text-sm hover:bg-[#c5f020] transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Branch
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 bg-red-950 border border-red-800 rounded-xl text-red-400 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
          <button onClick={() => setError(null)} className="ml-auto"><X className="w-4 h-4" /></button>
        </div>
      )}

      {branches.length === 0 ? (
        <KineticCard className="text-center py-12 text-[#71717a]">
          <Building2 className="w-8 h-8 mx-auto mb-2 opacity-40" />
          <p className="text-sm">No branches added yet.</p>
        </KineticCard>
      ) : (
        <div className="space-y-3">
          {branches.map((branch) => (
            <KineticCard key={branch.id} className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-[#27272a] flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5 text-[#71717a]" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-[#f4f4f5]">{branch.name}</p>
                <p className="text-xs text-[#71717a] truncate">
                  {branch.address}, {branch.city}
                </p>
              </div>
              <Toggle value={branch.isActive} onChange={() => toggleBranch(branch)} />
            </KineticCard>
          ))}
        </div>
      )}

      {/* Add Branch Dialog */}
      <Dialog.Root open={dialogOpen} onOpenChange={setDialogOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/70 z-50 backdrop-blur-sm" />
          <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-full max-w-md bg-[#18181b] border border-[#27272a] rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <Dialog.Title className="text-lg font-bold text-[#f4f4f5]">Add Branch</Dialog.Title>
              <Dialog.Close className="text-[#71717a] hover:text-[#f4f4f5] transition-colors p-1 rounded-lg hover:bg-[#27272a]">
                <X className="w-5 h-5" />
              </Dialog.Close>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <Field label="Branch Name" error={errors.name?.message}>
                <input {...register('name')} placeholder="e.g. Koramangala Branch" className={inputCls} />
              </Field>
              <Field label="Address" error={errors.address?.message}>
                <input {...register('address')} placeholder="123 Main Street" className={inputCls} />
              </Field>
              <Field label="City" error={errors.city?.message}>
                <input {...register('city')} placeholder="Bengaluru" className={inputCls} />
              </Field>

              <div className="flex gap-3 pt-2">
                <Dialog.Close
                  type="button"
                  className="flex-1 py-2.5 bg-[#27272a] text-[#f4f4f5] font-medium rounded-xl text-sm hover:bg-[#3f3f46] transition-colors"
                >
                  Cancel
                </Dialog.Close>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2.5 bg-[#D1FF26] text-black font-semibold rounded-xl text-sm hover:bg-[#c5f020] disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  Add Branch
                </button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}

// ─── Privacy Tab ──────────────────────────────────────────────────────────────

function PrivacyOpsTab({ gymId }: { gymId: string }) {
  const [members, setMembers] = useState<Member[]>([])
  const [selectedUid, setSelectedUid] = useState('')
  const [consent, setConsent] = useState<UserConsentRecord | null>(null)
  const [deletionStatus, setDeletionStatus] = useState<DeletionStatusRecord | null>(null)
  const [exports, setExports] = useState<DsarExportRecord[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const unsub = subscribeToMembers(
      gymId,
      (data) => setMembers(data),
      [],
      (err) => setError(err.message)
    )
    return unsub
  }, [gymId])

  async function loadPrivacySnapshot(uidOverride?: string) {
    const uid = (uidOverride ?? selectedUid).trim()
    if (!uid) {
      setError('Select or enter a user UID to inspect privacy state.')
      return
    }

    setLoading(true)
    setError(null)
    try {
      const [consentData, deletionData, exportData] = await Promise.all([
        getUserConsentRecord(uid),
        getUserDeletionStatus(uid),
        listUserDsarExports(uid),
      ])
      setConsent(consentData)
      setDeletionStatus(deletionData)
      setExports(exportData)
      setSelectedUid(uid)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load privacy snapshot')
    } finally {
      setLoading(false)
    }
  }

  const memberOptions = [...members]
    .filter((member) => Boolean(member.userId))
    .sort((a, b) => a.name.localeCompare(b.name))

  const formatTs = (value?: number | null) =>
    typeof value === 'number' ? new Date(value).toLocaleString() : 'Not available'

  return (
    <div className="space-y-5 max-w-4xl">
      <KineticCard className="space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[#f4f4f5]">Privacy Operations</h2>
          <p className="text-xs text-[#71717a] mt-1">
            Inspect consent, deletion lifecycle status, and DSAR export runs for member accounts.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          <div className="lg:col-span-2 space-y-1.5">
            <label className="text-xs font-medium text-[#71717a]">Member Account</label>
            <select
              value={selectedUid}
              onChange={(e) => setSelectedUid(e.target.value)}
              className={inputCls}
            >
              <option value="">Select a member</option>
              {memberOptions.map((member) => (
                <option key={member.id} value={member.userId}>
                  {member.name} ({member.userId})
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#71717a]">Manual UID</label>
            <input
              value={selectedUid}
              onChange={(e) => setSelectedUid(e.target.value)}
              placeholder="Enter Firebase UID"
              className={inputCls}
            />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => loadPrivacySnapshot()}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#D1FF26] text-black font-semibold rounded-xl text-sm hover:bg-[#c5f020] disabled:opacity-50 transition-colors"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldAlert className="w-4 h-4" />}
            Load Privacy Snapshot
          </button>
          <p className="text-xs text-[#52525b]">Reads from Firestore compliance records.</p>
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 bg-red-950 border border-red-800 rounded-xl text-red-400 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}
      </KineticCard>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <KineticCard className="space-y-3">
          <h3 className="text-sm font-semibold text-[#f4f4f5]">Consent Snapshot</h3>
          {consent ? (
            <div className="space-y-2 text-sm text-[#f4f4f5]">
              <p>Analytics: <span className="text-[#71717a]">{consent.analyticsEnabled ? 'Enabled' : 'Disabled'}</span></p>
              <p>Marketing: <span className="text-[#71717a]">{consent.marketingEnabled ? 'Enabled' : 'Disabled'}</span></p>
              <p>Crash Reporting: <span className="text-[#71717a]">{consent.crashReportingEnabled ? 'Enabled' : 'Disabled'}</span></p>
              <p>Version: <span className="text-[#71717a]">{consent.version}</span></p>
              <p>Updated: <span className="text-[#71717a]">{formatTs(consent.updatedAt)}</span></p>
            </div>
          ) : (
            <p className="text-xs text-[#71717a]">No consent record found for selected UID.</p>
          )}
        </KineticCard>

        <KineticCard className="space-y-3">
          <h3 className="text-sm font-semibold text-[#f4f4f5]">Deletion Lifecycle</h3>
          {deletionStatus ? (
            <div className="space-y-2 text-sm text-[#f4f4f5]">
              <p>Status: <span className="text-[#71717a]">{deletionStatus.status}</span></p>
              <p>Run ID: <span className="text-[#71717a]">{deletionStatus.runId ?? 'Not available'}</span></p>
              <p>Backend Cleared: <span className="text-[#71717a]">{formatTs(deletionStatus.backendClearedAt)}</span></p>
              <p>Completed: <span className="text-[#71717a]">{formatTs(deletionStatus.completedAt)}</span></p>
              <p>
                Required Surfaces:{' '}
                <span className="text-[#71717a]">
                  {deletionStatus.requiredClientSurfaces?.length
                    ? deletionStatus.requiredClientSurfaces.join(', ')
                    : 'None'}
                </span>
              </p>
            </div>
          ) : (
            <p className="text-xs text-[#71717a]">No deletion status record found for selected UID.</p>
          )}
        </KineticCard>
      </div>

      <KineticCard>
        <h3 className="text-sm font-semibold text-[#f4f4f5] mb-3">Recent DSAR Exports</h3>
        {exports.length === 0 ? (
          <p className="text-xs text-[#71717a]">No export records found for this account.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[#71717a] border-b border-[#27272a]">
                  <th className="py-2 pr-4 font-medium">Export ID</th>
                  <th className="py-2 pr-4 font-medium">Status</th>
                  <th className="py-2 pr-4 font-medium">Format</th>
                  <th className="py-2 pr-4 font-medium">Requested</th>
                  <th className="py-2 font-medium">Size</th>
                </tr>
              </thead>
              <tbody>
                {exports.map((record) => (
                  <tr key={record.id} className="border-b border-[#27272a]/60 text-[#f4f4f5]">
                    <td className="py-2 pr-4 font-mono text-xs">{record.id}</td>
                    <td className="py-2 pr-4">{record.status}</td>
                    <td className="py-2 pr-4 uppercase">{record.format}</td>
                    <td className="py-2 pr-4 text-[#71717a]">{formatTs(record.requestedAt)}</td>
                    <td className="py-2 text-[#71717a]">
                      {typeof record.sizeBytes === 'number' ? `${record.sizeBytes} B` : 'N/A'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </KineticCard>
    </div>
  )
}

// ─── Admin Users Tab ──────────────────────────────────────────────────────────
interface AdminUser {
  uid: string
  email: string
  role: 'owner' | 'manager'
  displayName?: string
  gymId: string
}

function AdminUsersTab({ user }: { user: AdminUser }) {
  return (
    <div className="space-y-5 max-w-xl">
      <h2 className="text-base font-semibold text-[#f4f4f5]">Admin Users</h2>

      {/* Info banner */}
      <div className="flex items-start gap-3 p-4 bg-blue-950/40 border border-blue-800/40 rounded-xl">
        <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
        <div className="text-xs text-blue-300 space-y-1">
          <p className="font-semibold">Firebase Admin SDK Required</p>
          <p>
            Creating new admin users requires server-side Firebase Admin SDK with custom claims.
            This action must be performed via your backend API or Firebase Console.
          </p>
        </div>
      </div>

      {/* Current admins */}
      <div className="space-y-3">
        <p className="text-xs font-medium text-[#71717a] uppercase tracking-wide">
          Current Admin Users
        </p>

        {/* Current user */}
        <KineticCard className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-full bg-[#D1FF26]/10 flex items-center justify-center shrink-0">
            <span className="text-sm font-bold text-[#D1FF26]">
              {(user.displayName ?? user.email ?? '?').charAt(0).toUpperCase()}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-[#f4f4f5] truncate">
              {user.displayName ?? user.email}
            </p>
            <p className="text-xs text-[#71717a] truncate font-mono">{user.uid}</p>
          </div>
          <div className="flex flex-col items-end gap-1">
            <span className="text-[10px] font-semibold px-2 py-0.5 bg-[#D1FF26]/10 text-[#D1FF26] rounded-full uppercase">
              {user.role}
            </span>
            <span className="text-[10px] text-[#52525b]">You</span>
          </div>
        </KineticCard>
      </div>

      {/* How to add */}
      <KineticCard className="space-y-3">
        <p className="text-sm font-semibold text-[#f4f4f5]">How to Add an Admin User</p>
        <ol className="space-y-2 text-xs text-[#71717a] list-decimal list-inside">
          <li>Go to Firebase Console → Authentication</li>
          <li>Create or find the user account</li>
          <li>
            Use Firebase Admin SDK to set custom claim:{' '}
            <code className="bg-[#27272a] px-1.5 py-0.5 rounded text-[#f4f4f5]">
              role: &apos;manager&apos;
            </code>
          </li>
          <li>
            Add their UID to Firestore:{' '}
            <code className="bg-[#27272a] px-1.5 py-0.5 rounded text-[#f4f4f5]">
              gyms/{user.gymId}/adminUsers/{'{uid}'}
            </code>
          </li>
        </ol>
        <p className="text-xs text-[#52525b]">
          Gym ID:{' '}
          <code className="bg-[#27272a] px-1.5 py-0.5 rounded text-[#f4f4f5]">{user.gymId}</code>
        </p>
      </KineticCard>
    </div>
  )
}









