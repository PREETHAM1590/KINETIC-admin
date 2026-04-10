import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  where,
  orderBy,
  getDocs,
  updateDoc,
  addDoc,
  setDoc,
  deleteDoc,
  QueryConstraint,
  DocumentData,
  Timestamp,
} from 'firebase/firestore'
import { db } from './firebase'

function normalizeBookingStatus(status: string): string {
  const map: Record<string, string> = {
    'PAYMENT_PENDING': 'pending',
    'PENDING_APPROVAL': 'pending',
    'CONFIRMED': 'approved',
    'CANCELLED': 'cancelled',
    'COMPLETED': 'completed',
    'REJECTED': 'rejected',
  };
  return map[status] ?? status.toLowerCase();
}

import type {
  Member,
  Trainer,
  ServiceItem,
  Booking,
  DayAnalytics,
  AttendanceEntry,
  GymBranding,
  MembershipTierConfig,
  Branch,
  NotificationPreferences,
} from '@/types'

// ─── Gym Branding ─────────────────────────────────────────────────────────────

export function subscribeToGymBranding(
  gymId: string,
  callback: (branding: GymBranding | null) => void
) {
  const ref = doc(db, `gyms/${gymId}/branding/config`)
  return onSnapshot(ref,
    (snap) => {
      if (!snap.exists()) {
        callback(null)
        return
      }
      callback(snap.data() as GymBranding)
    },
    (error) => { console.error('Firestore listener error:', error) }
  )
}

export async function updateGymBranding(gymId: string, branding: Partial<GymBranding>) {
  const ref = doc(db, `gyms/${gymId}/branding/config`)
  await setDoc(ref, branding, { merge: true })
}

// ─── Members ──────────────────────────────────────────────────────────────────

export function subscribeToMembers(
  gymId: string,
  callback: (members: Member[]) => void,
  constraints: QueryConstraint[] = []
) {
  const ref = collection(db, `gyms/${gymId}/members`)
  const q = query(ref, ...constraints)
  return onSnapshot(q,
    (snap) => {
      const members = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Member))
      callback(members)
    },
    (error) => { console.error('Firestore listener error:', error) }
  )
}

export async function updateMember(gymId: string, memberId: string, data: Partial<Member>) {
  const ref = doc(db, `gyms/${gymId}/members/${memberId}`)
  await updateDoc(ref, data as DocumentData)
}

// ─── Trainers ─────────────────────────────────────────────────────────────────

export function subscribeToTrainers(
  gymId: string,
  callback: (trainers: Trainer[]) => void
) {
  const ref = collection(db, `gyms/${gymId}/trainers`)
  return onSnapshot(ref,
    (snap) => {
      const trainers = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Trainer))
      callback(trainers)
    },
    (error) => { console.error('Firestore listener error:', error) }
  )
}

export async function updateTrainer(gymId: string, trainerId: string, data: Partial<Trainer>) {
  const ref = doc(db, `gyms/${gymId}/trainers/${trainerId}`)
  await updateDoc(ref, data as DocumentData)
}

// ─── Services ─────────────────────────────────────────────────────────────────

export function subscribeToServices(
  gymId: string,
  callback: (services: ServiceItem[]) => void
) {
  const ref = collection(db, `gyms/${gymId}/services`)
  return onSnapshot(ref,
    (snap) => {
      const services = snap.docs.map((d) => ({ id: d.id, ...d.data() } as ServiceItem))
      callback(services)
    },
    (error) => { console.error('Firestore listener error:', error) }
  )
}

export async function createService(gymId: string, service: Omit<ServiceItem, 'id'>) {
  const ref = collection(db, `gyms/${gymId}/services`)
  const docRef = await addDoc(ref, service)
  return docRef.id
}

export async function updateService(gymId: string, serviceId: string, data: Partial<ServiceItem>) {
  const ref = doc(db, `gyms/${gymId}/services/${serviceId}`)
  await updateDoc(ref, data as DocumentData)
}

export async function deleteService(gymId: string, serviceId: string) {
  const ref = doc(db, `gyms/${gymId}/services/${serviceId}`)
  await deleteDoc(ref)
}

// ─── Bookings ─────────────────────────────────────────────────────────────────

export function subscribeToBookings(
  gymId: string,
  callback: (bookings: Booking[]) => void,
  constraints: QueryConstraint[] = []
) {
  const ref = collection(db, `gyms/${gymId}/bookings`)
  const q = query(ref, orderBy('slotTime', 'desc'), ...constraints)
  return onSnapshot(q,
    (snap) => {
      const bookings = snap.docs.map((d) => {
        const data = d.data()
        return { id: d.id, ...data, status: normalizeBookingStatus(data.status ?? '') } as Booking
      })
      callback(bookings)
    },
    (error) => { console.error('Firestore listener error:', error) }
  )
}

export async function updateBookingStatus(
  gymId: string,
  bookingId: string,
  status: Booking['status']
) {
  const ref = doc(db, `gyms/${gymId}/bookings/${bookingId}`)
  await updateDoc(ref, { status })
}

// ─── Analytics ────────────────────────────────────────────────────────────────

export async function getAnalyticsRange(
  gymId: string,
  startDate: string,
  endDate: string
): Promise<DayAnalytics[]> {
  const ref = collection(db, `gyms/${gymId}/analytics`)
  const q = query(
    ref,
    where('__name__', '>=', startDate),
    where('__name__', '<=', endDate)
  )
  const snap = await getDocs(q)
  return snap.docs.map((d) => ({ date: d.id, ...d.data() } as DayAnalytics))
}

// ─── Attendance ───────────────────────────────────────────────────────────────

export function subscribeToTodayAttendance(
  gymId: string,
  callback: (entries: AttendanceEntry[]) => void
) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const ref = collection(db, `gyms/${gymId}/attendance`)
  const q = query(ref, where('entryTime', '>=', today.getTime()), orderBy('entryTime', 'desc'))
  return onSnapshot(q,
    (snap) => {
      const entries = snap.docs.map((d) => ({ id: d.id, ...d.data() } as AttendanceEntry))
      callback(entries)
    },
    (error) => { console.error('Firestore listener error:', error) }
  )
}

export async function addManualEntry(
  gymId: string,
  entry: Omit<AttendanceEntry, 'id'>
): Promise<string> {
  const ref = collection(db, `gyms/${gymId}/attendance`)
  const docRef = await addDoc(ref, entry)
  return docRef.id
}

// ─── Settings ─────────────────────────────────────────────────────────────────

export function subscribeToMembershipTiers(
  gymId: string,
  callback: (tiers: MembershipTierConfig[]) => void
) {
  const ref = collection(db, `gyms/${gymId}/membershipTiers`)
  return onSnapshot(ref,
    (snap) => {
      const tiers = snap.docs.map((d) => ({ id: d.id, ...d.data() } as MembershipTierConfig))
      callback(tiers)
    },
    (error) => { console.error('Firestore listener error:', error) }
  )
}

export async function upsertMembershipTier(gymId: string, tier: MembershipTierConfig) {
  const ref = doc(db, `gyms/${gymId}/membershipTiers/${tier.id}`)
  await setDoc(ref, tier, { merge: true })
}

export async function createBranch(gymId: string, branch: Omit<Branch, 'id'>): Promise<string> {
  const ref = collection(db, `gyms/${gymId}/branches`)
  const docRef = await addDoc(ref, branch)
  return docRef.id
}

export async function updateBranchStatus(gymId: string, branchId: string, isActive: boolean) {
  const ref = doc(db, `gyms/${gymId}/branches/${branchId}`)
  await updateDoc(ref, { isActive })
}

export function subscribeToBranches(gymId: string, callback: (branches: Branch[]) => void) {
  const ref = collection(db, `gyms/${gymId}/branches`)
  return onSnapshot(ref,
    (snap) => {
      const branches = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Branch))
      callback(branches)
    },
    (error) => { console.error('Firestore listener error:', error) }
  )
}

export async function getNotificationPreferences(
  gymId: string,
  uid: string
): Promise<NotificationPreferences | null> {
  const ref = doc(db, `gyms/${gymId}/adminUsers/${uid}`)
  const snap = await getDoc(ref)
  if (!snap.exists()) return null
  return (snap.data()?.notificationPreferences as NotificationPreferences) ?? null
}

export async function updateNotificationPreferences(
  gymId: string,
  uid: string,
  prefs: NotificationPreferences
) {
  const ref = doc(db, `gyms/${gymId}/adminUsers/${uid}`)
  await updateDoc(ref, { notificationPreferences: prefs })
}
