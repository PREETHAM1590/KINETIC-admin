export type UserRole = 'owner' | 'manager'

export interface AdminUser {
  uid: string
  email: string
  role: UserRole
  gymId: string
  displayName?: string
}

export interface GymBranding {
  gymName: string
  logoUrl: string
  primaryColor: string
  tagline: string
}

export type MembershipTier = 'basic' | 'standard' | 'premium' | 'elite'
export type MembershipStatus = 'active' | 'expiring_soon' | 'paused' | 'expired'

export interface Member {
  id: string
  userId: string
  name: string
  email: string
  phone?: string
  membershipTier: MembershipTier
  status: MembershipStatus
  trainerId?: string
  trainerName?: string
  joinDate: number
  expiryMs: number
  pausedUntilMs?: number
  lastVisitMs: number
  billingPeriod: 'monthly' | 'annual'
  price: number
  streakDays?: number
}

export interface Trainer {
  id: string
  name: string
  email: string
  specialization: string[]
  clientIds: string[]
  rating: number
  retentionRate: number
  lastLoginMs?: number
}

export type BookingType = 'INSTANT' | 'APPROVAL' | 'PREPAID'
export type BookingCategory = 'Classes' | 'Facilities' | 'Trainer Sessions' | 'Shop'

export interface ServiceItem {
  id: string
  name: string
  icon: string
  category: BookingCategory
  bookingType: BookingType
  includedInTiers: MembershipTier[]
  payPerUsePrice: number
  durationMins: number
  capacity: number
  isActive: boolean
}

export type BookingStatus = 'pending' | 'approved' | 'rejected' | 'cancelled' | 'completed'

export interface Booking {
  id: string
  userId: string
  userName: string
  serviceId: string
  serviceName: string
  slotTime: number
  status: BookingStatus
  paymentId?: string
  createdAt: number
}

export interface ConversationThread {
  id: string
  memberId: string
  trainerId: string
  memberName?: string
  lastMessage?: string
  lastMessageAt: number
  unreadCount: number
}

export interface DayAnalytics {
  date: string
  revenue: number
  newMembers: number
  bookingCount: number
  attendanceCount: number
}

export interface AttendanceEntry {
  id: string
  userId: string
  userName: string
  entryTime: number
  method: 'qr' | 'biometric' | 'manual'
}

export interface MembershipTierConfig {
  id: string
  name: string
  price: number
  durationDays: number
  features: string[]
  color: string
}

export interface Branch {
  id: string
  name: string
  address: string
  city: string
  isActive: boolean
}

export interface NotificationPreferences {
  memberExpiry: boolean
  newBooking: boolean
  pendingApproval: boolean
  memberAtRisk: boolean
  dailySummary: boolean
}

export interface StatCardData {
  label: string
  value: string | number
  trend?: number
  trendLabel?: string
  prefix?: string
  suffix?: string
}

export interface AlertData {
  id: string
  type: 'warning' | 'error' | 'info' | 'success'
  title: string
  description: string
  href?: string
  count?: number
}

export interface MRRData {
  month: string
  mrr: number
  newRevenue: number
  churnedRevenue: number
}

export interface ChurnData {
  month: string
  churnRate: number
  churned: number
  total: number
}

export interface HeatmapCell {
  day: number
  hour: number
  value: number
}

export interface UserConsentRecord {
  analyticsEnabled: boolean
  marketingEnabled: boolean
  crashReportingEnabled: boolean
  version: number
  source?: string
  updatedAt?: number | null
}

export interface DeletionStatusRecord {
  status: string
  runId?: string | null
  backendClearedAt?: number | null
  completedAt?: number | null
  requiredClientSurfaces?: string[]
  clientCleanup?: Record<string, unknown>
}

export interface DsarExportRecord {
  id: string
  uid: string
  status: string
  format: 'json' | 'csv'
  requestedAt?: number | null
  completedAt?: number | null
  sizeBytes?: number | null
}
