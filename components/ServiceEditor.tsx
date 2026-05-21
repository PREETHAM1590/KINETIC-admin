'use client'

import React, { useEffect } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import * as Label from '@radix-ui/react-label'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { X, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { ServiceItem, MembershipTier, BookingCategory, BookingType } from '@/types'

// ─── Schema ────────────────────────────────────────────────────────────────────

const CATEGORIES: [BookingCategory, ...BookingCategory[]] = [
  'Classes',
  'Facilities',
  'Trainer Sessions',
  'Shop',
]
const BOOKING_TYPES: [BookingType, ...BookingType[]] = ['INSTANT', 'APPROVAL', 'PREPAID']
const TIERS: MembershipTier[] = ['basic', 'standard', 'premium', 'elite']

const schema = z.object({
  name: z.string().min(1, 'Name is required'),
  icon: z.string().min(1, 'Icon is required'),
  category: z.enum(CATEGORIES),
  bookingType: z.enum(BOOKING_TYPES),
  includedInTiers: z.array(z.enum(['basic', 'standard', 'premium', 'elite'] as [MembershipTier, ...MembershipTier[]])),
  payPerUsePrice: z.coerce.number().min(0, 'Must be ≥ 0'),
  durationMins: z.coerce.number().min(1, 'Must be ≥ 1 min'),
  capacity: z.coerce.number().min(1, 'Must be ≥ 1'),
  isActive: z.boolean(),
})

type FormValues = z.infer<typeof schema>

// ─── Props ─────────────────────────────────────────────────────────────────────

interface ServiceEditorProps {
  gymId: string
  service?: ServiceItem
  open: boolean
  onClose: () => void
  onSave: (data: Omit<ServiceItem, 'id'>) => Promise<void>
}

// ─── Shared input styles ────────────────────────────────────────────────────────

const inputCls = cn(
  'w-full bg-[#27272a] border border-[#3f3f46] rounded-lg px-3 py-2.5 text-sm',
  'text-[#f4f4f5] placeholder:text-[#52525b]',
  'focus:outline-none focus:ring-2 focus:ring-[#D1FF26]/40 focus:border-[#D1FF26]/60',
  'transition-colors'
)

const labelCls = 'text-xs font-medium text-[#a1a1aa] mb-1.5 block'
const errorCls = 'text-xs text-red-400 mt-1'

// ─── Component ─────────────────────────────────────────────────────────────────

export function ServiceEditor({ gymId: _gymId, service, open, onClose, onSave }: ServiceEditorProps) {
  const isEditing = Boolean(service)

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: service
      ? {
          name: service.name,
          icon: service.icon,
          category: service.category,
          bookingType: service.bookingType,
          includedInTiers: service.includedInTiers,
          payPerUsePrice: service.payPerUsePrice,
          durationMins: service.durationMins,
          capacity: service.capacity,
          isActive: service.isActive,
        }
      : {
          name: '',
          icon: '🏋️',
          category: 'Classes',
          bookingType: 'INSTANT',
          includedInTiers: [],
          payPerUsePrice: 0,
          durationMins: 60,
          capacity: 20,
          isActive: true,
        },
  })

  // Reset form when the service prop changes (e.g. opening a different item to edit)
  useEffect(() => {
    if (open) {
      reset(
        service
          ? {
              name: service.name,
              icon: service.icon,
              category: service.category,
              bookingType: service.bookingType,
              includedInTiers: service.includedInTiers,
              payPerUsePrice: service.payPerUsePrice,
              durationMins: service.durationMins,
              capacity: service.capacity,
              isActive: service.isActive,
            }
          : {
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
      )
    }
  }, [open, service, reset])

  async function onSubmit(values: FormValues) {
    await onSave(values)
    onClose()
  }

  return (
    <Dialog.Root open={open} onOpenChange={(o) => { if (!o) onClose() }}>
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
            <Dialog.Title className="text-lg font-bold text-[#f4f4f5]">
              {isEditing ? 'Edit Service' : 'Add Service'}
            </Dialog.Title>
            <Dialog.Close asChild>
              <button className="w-8 h-8 flex items-center justify-center rounded-lg text-[#71717a] hover:text-[#f4f4f5] hover:bg-[#27272a] transition-colors">
                <X className="w-4 h-4" />
              </button>
            </Dialog.Close>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit(onSubmit)} className="px-6 py-5 space-y-5">
            {/* Name + Icon row */}
            <div className="grid grid-cols-[1fr_80px] gap-3">
              <div>
                <Label.Root className={labelCls} htmlFor="name">Service Name</Label.Root>
                <input
                  id="name"
                  {...register('name')}
                  placeholder="e.g. Morning Yoga"
                  className={inputCls}
                />
                {errors.name && <p className={errorCls}>{errors.name.message}</p>}
              </div>
              <div>
                <Label.Root className={labelCls} htmlFor="icon">Icon</Label.Root>
                <input
                  id="icon"
                  {...register('icon')}
                  placeholder="🏋️"
                  className={cn(inputCls, 'text-center text-xl')}
                  maxLength={4}
                />
                {errors.icon && <p className={errorCls}>{errors.icon.message}</p>}
              </div>
            </div>

            {/* Category + Booking Type */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label.Root className={labelCls} htmlFor="category">Category</Label.Root>
                <select id="category" {...register('category')} className={inputCls}>
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                {errors.category && <p className={errorCls}>{errors.category.message}</p>}
              </div>
              <div>
                <Label.Root className={labelCls} htmlFor="bookingType">Booking Type</Label.Root>
                <select id="bookingType" {...register('bookingType')} className={inputCls}>
                  {BOOKING_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
                {errors.bookingType && <p className={errorCls}>{errors.bookingType.message}</p>}
              </div>
            </div>

            {/* Duration + Capacity + Price */}
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label.Root className={labelCls} htmlFor="durationMins">Duration (min)</Label.Root>
                <input
                  id="durationMins"
                  type="number"
                  min={1}
                  {...register('durationMins')}
                  className={inputCls}
                />
                {errors.durationMins && <p className={errorCls}>{errors.durationMins.message}</p>}
              </div>
              <div>
                <Label.Root className={labelCls} htmlFor="capacity">Capacity</Label.Root>
                <input
                  id="capacity"
                  type="number"
                  min={1}
                  {...register('capacity')}
                  className={inputCls}
                />
                {errors.capacity && <p className={errorCls}>{errors.capacity.message}</p>}
              </div>
              <div>
                <Label.Root className={labelCls} htmlFor="payPerUsePrice">Pay-per-use (₹)</Label.Root>
                <input
                  id="payPerUsePrice"
                  type="number"
                  min={0}
                  step={0.01}
                  {...register('payPerUsePrice')}
                  className={inputCls}
                />
                {errors.payPerUsePrice && <p className={errorCls}>{errors.payPerUsePrice.message}</p>}
              </div>
            </div>

            {/* Included In Tiers */}
            <div>
              <p className={labelCls}>Included In Tiers</p>
              <Controller
                control={control}
                name="includedInTiers"
                render={({ field }) => (
                  <div className="flex gap-3 flex-wrap">
                    {TIERS.map((tier) => {
                      const checked = field.value.includes(tier)
                      return (
                        <label
                          key={tier}
                          className={cn(
                            'flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer transition-colors select-none',
                            checked
                              ? 'border-[#D1FF26]/50 bg-[#D1FF26]/10 text-[#D1FF26]'
                              : 'border-[#3f3f46] text-[#71717a] hover:border-[#52525b]'
                          )}
                        >
                          <input
                            type="checkbox"
                            className="sr-only"
                            checked={checked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                field.onChange([...field.value, tier])
                              } else {
                                field.onChange(field.value.filter((t) => t !== tier))
                              }
                            }}
                          />
                          <span className="text-xs font-medium capitalize">{tier}</span>
                        </label>
                      )
                    })}
                  </div>
                )}
              />
            </div>

            {/* Active toggle */}
            <Controller
              control={control}
              name="isActive"
              render={({ field }) => (
                <label className="flex items-center justify-between p-3 bg-[#27272a] rounded-lg cursor-pointer">
                  <div>
                    <p className="text-sm font-medium text-[#f4f4f5]">Active</p>
                    <p className="text-xs text-[#71717a]">Visible and bookable by members</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={field.value}
                    onClick={() => field.onChange(!field.value)}
                    className={cn(
                      'relative w-11 h-6 rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-[#D1FF26]/40',
                      field.value ? 'bg-[#D1FF26]' : 'bg-[#3f3f46]'
                    )}
                  >
                    <span
                      className={cn(
                        'absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform',
                        field.value ? 'translate-x-5' : 'translate-x-0'
                      )}
                    />
                  </button>
                </label>
              )}
            />

            {/* Footer actions */}
            <div className="flex gap-3 pt-2 border-t border-[#27272a]">
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="flex-1 py-2.5 rounded-lg border border-[#3f3f46] text-sm font-medium text-[#71717a] hover:text-[#f4f4f5] hover:border-[#52525b] transition-colors"
                >
                  Cancel
                </button>
              </Dialog.Close>
              <button
                type="submit"
                disabled={isSubmitting}
                className={cn(
                  'flex-1 py-2.5 rounded-lg text-sm font-bold transition-colors',
                  'bg-[#D1FF26] text-black hover:bg-[#c8f520]',
                  'disabled:opacity-50 disabled:cursor-not-allowed',
                  'flex items-center justify-center gap-2'
                )}
              >
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {isEditing ? 'Save Changes' : 'Add Service'}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
