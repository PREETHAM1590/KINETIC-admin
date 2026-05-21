import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  where,
  orderBy,
  getDocs,
  limit,
  updateDoc,
  addDoc,
  setDoc,
  deleteDoc,
  QueryConstraint,
  DocumentData,
} from 'firebase/firestore'

import { db } from './firebase'
import { toMs } from './utils'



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

  ConversationThread,

  DayAnalytics,

  AttendanceEntry,

  GymBranding,

  MembershipTierConfig,

  Branch,

  NotificationPreferences,

  UserConsentRecord,

  DeletionStatusRecord,

  DsarExportRecord,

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

  constraints: QueryConstraint[] = [],

  onError?: (error: Error) => void

) {

  const ref = collection(db, `gyms/${gymId}/members`)

  const q = query(ref, ...constraints)

  return onSnapshot(q,

    (snap) => {

      const members = snap.docs.map((d) => {
        const raw = d.data()
        return {
          id: d.id,
          ...raw,
          name: raw.name ?? '',
          email: raw.email ?? '',
          joinDate: toMs(raw.joinDate),
          expiryMs: toMs(raw.expiryMs),
          lastVisitMs: toMs(raw.lastVisitMs),
          pausedUntilMs: raw.pausedUntilMs ? toMs(raw.pausedUntilMs) : undefined,
        } as Member
      })

      callback(members)

    },

    (error) => { console.error('Firestore listener error:', error); onError?.(error) }

  )

}



export async function updateMember(gymId: string, memberId: string, data: Partial<Member>) {

  const ref = doc(db, `gyms/${gymId}/members/${memberId}`)

  await updateDoc(ref, data as DocumentData)

}

export async function createMember(gymId: string, data: Omit<Member, 'id'>) {
  const ref = collection(db, `gyms/${gymId}/members`)
  const docRef = await addDoc(ref, data)
  return docRef.id
}



// ─── Trainers ─────────────────────────────────────────────────────────────────



export function subscribeToTrainers(

  gymId: string,

  callback: (trainers: Trainer[]) => void,

  onError?: (error: Error) => void

) {

  const ref = collection(db, `gyms/${gymId}/trainers`)

  return onSnapshot(ref,

    (snap) => {

      const trainers = snap.docs.map((d) => {
        const raw = d.data()
        return {
          id: d.id,
          ...raw,
          name: raw.name ?? '',
          email: raw.email ?? '',
          clientIds: raw.clientIds ?? [],
          specialization: raw.specialization ?? [],
          rating: raw.rating ?? 0,
          retentionRate: raw.retentionRate ?? 0,
          lastLoginMs: raw.lastLoginMs ? toMs(raw.lastLoginMs) : undefined,
        } as Trainer
      })

      callback(trainers)

    },

    (error) => { console.error('Firestore listener error:', error); onError?.(error) }

  )

}



export async function updateTrainer(gymId: string, trainerId: string, data: Partial<Trainer>) {

  const ref = doc(db, `gyms/${gymId}/trainers/${trainerId}`)

  await updateDoc(ref, data as DocumentData)

}

export async function createTrainer(gymId: string, data: Omit<Trainer, 'id'>) {
  const ref = collection(db, `gyms/${gymId}/trainers`)
  const docRef = await addDoc(ref, data)
  return docRef.id
}

export async function deleteTrainer(gymId: string, trainerId: string) {
  const ref = doc(db, `gyms/${gymId}/trainers/${trainerId}`)
  await deleteDoc(ref)
}



// ─── Services ─────────────────────────────────────────────────────────────────



export function subscribeToServices(

  gymId: string,

  callback: (services: ServiceItem[]) => void,

  onError?: (error: Error) => void

) {

  const ref = collection(db, `gyms/${gymId}/services`)

  return onSnapshot(ref,

    (snap) => {

      const services = snap.docs.map((d) => ({ id: d.id, ...d.data() } as ServiceItem))

      callback(services)

    },

    (error) => { console.error('Firestore listener error:', error); onError?.(error) }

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

  constraints: QueryConstraint[] = [],

  onError?: (error: Error) => void

) {

  const ref = collection(db, `gyms/${gymId}/bookings`)

  const q = query(ref, orderBy('slotTime', 'desc'), ...constraints)

  return onSnapshot(q,

    (snap) => {

      const bookings = snap.docs.map((d) => {

        const data = d.data()

        return {
          id: d.id,
          ...data,
          userName: data.userName ?? 'Unknown',
          serviceName: data.serviceName ?? '',
          slotTime: toMs(data.slotTime),
          createdAt: toMs(data.createdAt),
          status: normalizeBookingStatus(data.status ?? ''),
        } as Booking

      })

      callback(bookings)

    },

    (error) => { console.error('Firestore listener error:', error); onError?.(error) }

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



export function subscribeToConversations(

  gymId: string,

  callback: (threads: ConversationThread[]) => void,

  onError?: (error: Error) => void

) {

  // Conversations are stored at top-level /conversations/{conversationId} with a gymId field.
  // The admin role has read access (see Firestore rules). Filter by gymId to scope to this gym.
  const ref = collection(db, 'conversations')

  const q = query(ref, where('gymId', '==', gymId), orderBy('lastMessageAt', 'desc'))

  return onSnapshot(q,

    (snap) => {

      const threads = snap.docs.map((d) => {
        const raw = d.data()
        return {
          id: d.id,
          ...raw,
          lastMessageAt: toMs(raw.lastMessageAt),
        } as ConversationThread
      })

      callback(threads)

    },

    (error) => { console.error('Firestore listener error:', error); onError?.(error) }

  )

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

export async function getRecentAttendance(
  gymId: string,
  days = 30
): Promise<{ entryTime: number }[]> {
  const since = Date.now() - days * 86_400_000
  const ref = collection(db, `gyms/${gymId}/attendance`)
  const q = query(ref, where('entryTime', '>=', since), orderBy('entryTime', 'desc'))
  const snap = await getDocs(q)
  return snap.docs.map((d) => ({ entryTime: toMs(d.data().entryTime) }))
}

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

      const entries = snap.docs.map((d) => {
        const raw = d.data()
        return {
          ...raw,
          id: d.id,
          entryTime: toMs(raw.entryTime),
          memberName: raw.memberName ?? '',
        } as unknown as AttendanceEntry
      })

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


// ─── Privacy Operations ──────────────────────────────────────────────────────

export async function getUserConsentRecord(uid: string): Promise<UserConsentRecord | null> {
  const ref = doc(db, `users/${uid}/privacy/consent`)
  const snap = await getDoc(ref)
  if (!snap.exists()) return null

  const data = snap.data() as Record<string, unknown>
  return {
    analyticsEnabled: Boolean(data.analyticsEnabled ?? false),
    marketingEnabled: Boolean(data.marketingEnabled ?? false),
    crashReportingEnabled: Boolean(data.crashReportingEnabled ?? true),
    version: Number(data.version ?? 1),
    source: typeof data.source === 'string' ? data.source : undefined,
    updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : null,
  }
}

export async function getUserDeletionStatus(uid: string): Promise<DeletionStatusRecord | null> {
  const ref = doc(db, `deletion_status/${uid}`)
  const snap = await getDoc(ref)
  if (!snap.exists()) return null

  const data = snap.data() as Record<string, unknown>
  return {
    status: typeof data.status === 'string' ? data.status : 'unknown',
    runId: typeof data.runId === 'string' ? data.runId : null,
    backendClearedAt: typeof data.backendClearedAt === 'number' ? data.backendClearedAt : null,
    completedAt: typeof data.completedAt === 'number' ? data.completedAt : null,
    requiredClientSurfaces: Array.isArray(data.requiredClientSurfaces)
      ? data.requiredClientSurfaces.map(String)
      : [],
    clientCleanup: typeof data.clientCleanup === 'object' && data.clientCleanup != null
      ? (data.clientCleanup as Record<string, unknown>)
      : {},
  }
}

export async function listUserDsarExports(uid: string, take = 10): Promise<DsarExportRecord[]> {
  const ref = collection(db, 'dsar_exports')
  const q = query(ref, where('uid', '==', uid), limit(take))
  const snap = await getDocs(q)

  return snap.docs.map((docSnap) => {
    const data = docSnap.data() as Record<string, unknown>
    const format: 'json' | 'csv' = data.format === 'csv' ? 'csv' : 'json'
    return {
      id: docSnap.id,
      uid,
      status: typeof data.status === 'string' ? data.status : 'unknown',
      format,
      requestedAt: typeof data.requestedAt === 'number' ? data.requestedAt : null,
      completedAt: typeof data.completedAt === 'number' ? data.completedAt : null,
      sizeBytes: typeof data.sizeBytes === 'number' ? data.sizeBytes : null,
    }
  }).sort((a, b) => (b.requestedAt ?? 0) - (a.requestedAt ?? 0))
}











