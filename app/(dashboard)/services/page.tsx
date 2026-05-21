'use client'

import React, { useEffect, useState } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import * as Dialog from '@radix-ui/react-dialog'
import { Plus, Edit2, Trash2, Power, Loader2, X, AlertCircle } from 'lucide-react'
import { useAuth } from '@/components/AuthProvider'
import { KineticCard } from '@/components/KineticCard'
import { StatCard } from '@/components/StatCard'
import {
  subscribeToServices,
  createService,
  updateService,
  deleteService,
} from '@/lib/firestore'
import { cn } from '@/lib/utils'
import type { ServiceItem, BookingCategory, BookingType, MembershipTier } from '@/types'

// ─── Zod Schema ───────────────────────────────────────────────────────────────

const serviceSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  icon: z.string().min(1, 'Icon is required'),
  category: z.enum(['Classes', 'Facilities', 'Trainer Sessions', 'Shop']),
  bookingType: z.enum(['INSTANT', 'APPROVAL', 'PREPAID']),
  includedInTiers: z.array(z.enum(['basic', 'standard', 'premium', 'elite'])),
  payPerUsePrice: z.number().min(0, 'Price must be 0 or more'),
  durationMins: z.number().min(1, 'Duration must be at least 1 minute'),
  capacity: z.number().min(1, 'Capacity must be at least 1'),
  isActive: z.boolean(),
})

type ServiceFormData = z.infer<typeof serviceSchema>

// ─── Constants ────────────────────────────────────────────────────────────────

const CATEGORIES: BookingCategory[] = ['Classes', 'Facilities', 'Trainer Sessions', 'Shop']
const BOOKING_TYPES: BookingType[] = ['INSTANT', 'APPROVAL', 'PREPAID']
const TIERS: MembershipTier[] = ['basic', 'standard', 'premium', 'elite']

const CATEGORY_COLORS: Record<BookingCategory, string> = {
  Classes: 'bg-blue-950 text-blue-400',
  Facilities: 'bg-purple-950 text-purple-400',
  'Trainer Sessions': 'bg-orange-950 text-orange-400',
  Shop: 'bg-green-950 text-green-400',
}

const BOOKING_TYPE_COLORS: Record<BookingType, string> = {
  INSTANT: 'bg-[#D1FF26]/10 text-[#D1FF26]',
  APPROVAL: 'bg-yellow-950 text-yellow-400',
  PREPAID: 'bg-pink-950 text-pink-400',
}

const TIER_COLORS: Record<MembershipTier, string> = {
  basic: 'bg-[#27272a] text-[#71717a]',
  standard: 'bg-purple-950 text-purple-400',
  premium: 'bg-blue-950 text-blue-400',
  elite: 'bg-[#D1FF26]/10 text-[#D1FF26]',
}

const DEFAULT_FORM_VALUES: ServiceFormData = {
  name: '',
  icon: '🏋️',
  category: 'Classes',
  bookingType: 'INSTANT',
  includedInTiers: [],
  payPerUsePrice: 0,
  durationMins: 60,
  capacity: 20,
  isActive: true,
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ServicesPage() {
  const { user } = useAuth()
  const [services, setServices] = useState<ServiceItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeCategory, setActiveCategory] = useState<BookingCategory | 'All'>('All')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingService, setEditingService] = useState<ServiceItem | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors },
  } = useForm<ServiceFormData>({
    resolver: zodResolver(serviceSchema),
    defaultValues: DEFAULT_FORM_VALUES,
  })

  useEffect(() => {
    if (!user?.gymId) return
    const unsub = subscribeToServices(user.gymId, (data) => {
      setServices(data)
      setLoading(false)
    })
    return unsub
  }, [user?.gymId])

  const filtered =
    activeCategory === 'All' ? services : services.filter((s) => s.category === activeCategory)

  const grouped = CATEGORIES.reduce<Record<BookingCategory, ServiceItem[]>>(
    (acc, cat) => {
      acc[cat] = filtered.filter((s) => s.category === cat)
      return acc
    },
    { Classes: [], Facilities: [], 'Trainer Sessions': [], Shop: [] }
  )

  function openAddDialog() {
    setEditingService(null)
    reset(DEFAULT_FORM_VALUES)
    setDialogOpen(true)
  }

  function openEditDialog(service: ServiceItem) {
    setEditingService(service)
    reset({
      name: service.name,
      icon: service.icon,
      category: service.category,
      bookingType: service.bookingType,
      includedInTiers: service.includedInTiers,
      payPerUsePrice: service.payPerUsePrice,
      durationMins: service.durationMins,
      capacity: service.capacity,
      isActive: service.isActive,
    })
    setDialogOpen(true)
  }

  async function onSubmit(data: ServiceFormData) {
    if (!user?.gymId) return
    setSubmitting(true)
    try {
      if (editingService) {
        await updateService(user.gymId, editingService.id, data)
      } else {
        await createService(user.gymId, data)
      }
      setDialogOpen(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save service')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete(service: ServiceItem) {
    if (!user?.gymId) return
    if (!confirm(`Delete "${service.name}"? This cannot be undone.`)) return
    setDeletingId(service.id)
    try {
      await deleteService(user.gymId, service.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete service')
    } finally {
      setDeletingId(null)
    }
  }

  async function handleToggle(service: ServiceItem) {
    if (!user?.gymId) return
    try {
      await updateService(user.gymId, service.id, { isActive: !service.isActive })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update service')
    }
  }

  // ─── Loading skeleton ──────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="p-6 space-y-6">
        <div className="h-8 w-56 bg-[#27272a] animate-pulse rounded-lg" />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-24 bg-[#18181b] animate-pulse rounded-2xl" />
          ))}
        </div>
        <div className="flex gap-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-8 w-20 bg-[#18181b] animate-pulse rounded-full" />
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-52 bg-[#18181b] animate-pulse rounded-2xl" />
          ))}
        </div>
      </div>
    )
  }

  const activeCount = services.filter((s) => s.isActive).length
  const categoryCountMap = CATEGORIES.reduce<Record<string, number>>((acc, cat) => {
    acc[cat] = services.filter((s) => s.category === cat).length
    return acc
  }, {})

  return (
    <div className="p-6 space-y-6 min-h-screen">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black italic text-[#f4f4f5]">Services Catalog</h1>
          <p className="text-sm text-[#71717a] mt-0.5">Manage gym services and offerings</p>
        </div>
        <button
          onClick={openAddDialog}
          className="flex items-center gap-2 px-4 py-2.5 bg-[#D1FF26] text-black font-semibold rounded-xl text-sm hover:bg-[#c5f020] transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Service
        </button>
      </div>

      {/* Error banner */}
      {error && (
        <div className="flex items-center gap-2 p-3 bg-red-950 border border-red-800 rounded-xl text-red-400 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span className="flex-1">{error}</span>
          <button onClick={() => setError(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <StatCard label="Total Services" value={services.length} highlight />
        <StatCard label="Active" value={activeCount} />
        {CATEGORIES.map((cat) => (
          <StatCard key={cat} label={cat} value={categoryCountMap[cat] ?? 0} />
        ))}
      </div>

      {/* Category filter tabs */}
      <div className="flex gap-2 flex-wrap">
        {(['All', ...CATEGORIES] as const).map((cat) => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={cn(
              'px-4 py-1.5 rounded-full text-sm font-medium transition-colors',
              activeCategory === cat
                ? 'bg-[#D1FF26] text-black'
                : 'bg-[#18181b] text-[#71717a] border border-[#27272a] hover:border-[#3f3f46] hover:text-[#f4f4f5]'
            )}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Service cards grouped by category */}
      {CATEGORIES.filter((cat) => activeCategory === 'All' || activeCategory === cat).map((cat) => {
        const catServices = grouped[cat]
        if (catServices.length === 0) return null
        return (
          <section key={cat} className="space-y-3">
            <h2 className="text-base font-semibold text-[#f4f4f5] flex items-center gap-2">
              {cat}
              <span className="text-xs font-normal text-[#71717a]">{catServices.length}</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {catServices.map((service) => (
                <ServiceCard
                  key={service.id}
                  service={service}
                  onEdit={openEditDialog}
                  onDelete={handleDelete}
                  onToggle={handleToggle}
                  isDeleting={deletingId === service.id}
                />
              ))}
            </div>
          </section>
        )
      })}

      {filtered.length === 0 && (
        <div className="text-center py-20 text-[#71717a]">
          <p className="text-4xl mb-3">🏋️</p>
          <p className="text-lg font-semibold text-[#f4f4f5]">No services found</p>
          <p className="text-sm mt-1">Add your first service to get started</p>
        </div>
      )}

      {/* Add / Edit Dialog */}
      <Dialog.Root open={dialogOpen} onOpenChange={setDialogOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/70 z-50 backdrop-blur-sm" />
          <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-full max-w-lg max-h-[90vh] overflow-y-auto bg-[#18181b] border border-[#27272a] rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <Dialog.Title className="text-lg font-bold text-[#f4f4f5]">
                {editingService ? 'Edit Service' : 'Add Service'}
              </Dialog.Title>
              <Dialog.Close className="text-[#71717a] hover:text-[#f4f4f5] transition-colors p-1 rounded-lg hover:bg-[#27272a]">
                <X className="w-5 h-5" />
              </Dialog.Close>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              {/* Name + Icon */}
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="text-xs font-medium text-[#71717a] block mb-1.5">
                    Service Name
                  </label>
                  <input
                    {...register('name')}
                    placeholder="e.g. Yoga Class"
                    className="w-full bg-[#27272a] border border-[#3f3f46] rounded-xl px-3 py-2.5 text-sm text-[#f4f4f5] placeholder:text-[#52525b] focus:outline-none focus:border-[#D1FF26] transition-colors"
                  />
                  {errors.name && (
                    <p className="text-red-400 text-xs mt-1">{errors.name.message}</p>
                  )}
                </div>
                <div>
                  <label className="text-xs font-medium text-[#71717a] block mb-1.5">Icon</label>
                  <input
                    {...register('icon')}
                    placeholder="🏋️"
                    className="w-full bg-[#27272a] border border-[#3f3f46] rounded-xl px-3 py-2.5 text-sm text-[#f4f4f5] placeholder:text-[#52525b] focus:outline-none focus:border-[#D1FF26] transition-colors text-center text-xl"
                  />
                  {errors.icon && (
                    <p className="text-red-400 text-xs mt-1">{errors.icon.message}</p>
                  )}
                </div>
              </div>

              {/* Category + Booking Type */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-[#71717a] block mb-1.5">
                    Category
                  </label>
                  <select
                    {...register('category')}
                    className="w-full bg-[#27272a] border border-[#3f3f46] rounded-xl px-3 py-2.5 text-sm text-[#f4f4f5] focus:outline-none focus:border-[#D1FF26] transition-colors"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-[#71717a] block mb-1.5">
                    Booking Type
                  </label>
                  <select
                    {...register('bookingType')}
                    className="w-full bg-[#27272a] border border-[#3f3f46] rounded-xl px-3 py-2.5 text-sm text-[#f4f4f5] focus:outline-none focus:border-[#D1FF26] transition-colors"
                  >
                    {BOOKING_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Included Tiers */}
              <div>
                <label className="text-xs font-medium text-[#71717a] block mb-2">
                  Included in Tiers
                </label>
                <div className="flex gap-4">
                  {TIERS.map((tier) => (
                    <Controller
                      key={tier}
                      name="includedInTiers"
                      control={control}
                      render={({ field }) => (
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={field.value.includes(tier)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                field.onChange([...field.value, tier])
                              } else {
                                field.onChange(field.value.filter((t) => t !== tier))
                              }
                            }}
                            className="accent-[#D1FF26] w-4 h-4"
                          />
                          <span className="text-sm text-[#f4f4f5] capitalize">{tier}</span>
                        </label>
                      )}
                    />
                  ))}
                </div>
              </div>

              {/* Price / Duration / Capacity */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-medium text-[#71717a] block mb-1.5">
                    Price (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    {...register('payPerUsePrice', { valueAsNumber: true })}
                    className="w-full bg-[#27272a] border border-[#3f3f46] rounded-xl px-3 py-2.5 text-sm text-[#f4f4f5] focus:outline-none focus:border-[#D1FF26] transition-colors"
                  />
                  {errors.payPerUsePrice && (
                    <p className="text-red-400 text-xs mt-1">{errors.payPerUsePrice.message}</p>
                  )}
                </div>
                <div>
                  <label className="text-xs font-medium text-[#71717a] block mb-1.5">
                    Duration (min)
                  </label>
                  <input
                    type="number"
                    min={1}
                    {...register('durationMins', { valueAsNumber: true })}
                    className="w-full bg-[#27272a] border border-[#3f3f46] rounded-xl px-3 py-2.5 text-sm text-[#f4f4f5] focus:outline-none focus:border-[#D1FF26] transition-colors"
                  />
                  {errors.durationMins && (
                    <p className="text-red-400 text-xs mt-1">{errors.durationMins.message}</p>
                  )}
                </div>
                <div>
                  <label className="text-xs font-medium text-[#71717a] block mb-1.5">
                    Capacity
                  </label>
                  <input
                    type="number"
                    min={1}
                    {...register('capacity', { valueAsNumber: true })}
                    className="w-full bg-[#27272a] border border-[#3f3f46] rounded-xl px-3 py-2.5 text-sm text-[#f4f4f5] focus:outline-none focus:border-[#D1FF26] transition-colors"
                  />
                  {errors.capacity && (
                    <p className="text-red-400 text-xs mt-1">{errors.capacity.message}</p>
                  )}
                </div>
              </div>

              {/* Active toggle */}
              <Controller
                name="isActive"
                control={control}
                render={({ field }) => (
                  <label className="flex items-center gap-3 cursor-pointer">
                    <button
                      type="button"
                      onClick={() => field.onChange(!field.value)}
                      className={cn(
                        'w-10 h-6 rounded-full transition-colors relative shrink-0',
                        field.value ? 'bg-[#D1FF26]' : 'bg-[#3f3f46]'
                      )}
                    >
                      <span
                        className={cn(
                          'block w-4 h-4 rounded-full bg-white absolute top-1 transition-all',
                          field.value ? 'left-5' : 'left-1'
                        )}
                      />
                    </button>
                    <span className="text-sm text-[#f4f4f5]">Active</span>
                  </label>
                )}
              />

              {/* Actions */}
              <div className="flex gap-3 pt-2">
                <Dialog.Close
                  type="button"
                  className="flex-1 py-2.5 bg-[#27272a] text-[#f4f4f5] font-medium rounded-xl text-sm hover:bg-[#3f3f46] transition-colors"
                >
                  Cancel
                </Dialog.Close>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 bg-[#D1FF26] text-black font-semibold rounded-xl text-sm hover:bg-[#c5f020] disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editingService ? 'Save Changes' : 'Create Service'}
                </button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}

// ─── Service Card ─────────────────────────────────────────────────────────────

interface ServiceCardProps {
  service: ServiceItem
  onEdit: (s: ServiceItem) => void
  onDelete: (s: ServiceItem) => void
  onToggle: (s: ServiceItem) => void
  isDeleting: boolean
}

function ServiceCard({ service, onEdit, onDelete, onToggle, isDeleting }: ServiceCardProps) {
  return (
    <KineticCard className="flex flex-col gap-3">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-2xl shrink-0">{service.icon}</span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#f4f4f5] truncate">{service.name}</p>
            <span
              className={cn(
                'inline-block text-[10px] font-medium px-2 py-0.5 rounded-full mt-0.5',
                CATEGORY_COLORS[service.category]
              )}
            >
              {service.category}
            </span>
          </div>
        </div>
        <button
          onClick={() => onToggle(service)}
          className={cn(
            'w-8 h-8 rounded-lg flex items-center justify-center transition-colors shrink-0',
            service.isActive ? 'bg-[#D1FF26]/10 text-[#D1FF26]' : 'bg-[#27272a] text-[#52525b]'
          )}
          title={service.isActive ? 'Disable service' : 'Enable service'}
        >
          <Power className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Badges */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <span
          className={cn(
            'text-[10px] font-medium px-2 py-0.5 rounded-full',
            BOOKING_TYPE_COLORS[service.bookingType]
          )}
        >
          {service.bookingType}
        </span>
        {service.includedInTiers.map((tier) => (
          <span
            key={tier}
            className={cn(
              'text-[10px] font-medium px-2 py-0.5 rounded-full capitalize',
              TIER_COLORS[tier]
            )}
          >
            {tier}
          </span>
        ))}
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-2 py-2 border-y border-[#27272a] text-center">
        <div>
          <p className="text-[10px] text-[#71717a] mb-0.5">Price</p>
          <p className="text-sm font-bold text-[#f4f4f5]">₹{service.payPerUsePrice}</p>
        </div>
        <div>
          <p className="text-[10px] text-[#71717a] mb-0.5">Duration</p>
          <p className="text-sm font-bold text-[#f4f4f5]">{service.durationMins}m</p>
        </div>
        <div>
          <p className="text-[10px] text-[#71717a] mb-0.5">Capacity</p>
          <p className="text-sm font-bold text-[#f4f4f5]">{service.capacity}</p>
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-1">
        <button
          onClick={() => onEdit(service)}
          className="flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium text-[#71717a] hover:text-[#f4f4f5] hover:bg-[#27272a] rounded-lg transition-colors"
        >
          <Edit2 className="w-3 h-3" />
          Edit
        </button>
        <button
          onClick={() => onDelete(service)}
          disabled={isDeleting}
          className="flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium text-red-500 hover:text-red-400 hover:bg-red-950/30 rounded-lg disabled:opacity-50 transition-colors"
        >
          {isDeleting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
          Delete
        </button>
      </div>
    </KineticCard>
  )
}
