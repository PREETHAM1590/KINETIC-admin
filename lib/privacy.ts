import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore'
import { getFunctions, httpsCallable } from 'firebase/functions'
import app, { db } from '@/lib/firebase'
import {
  getUserConsentRecord,
  getUserDeletionStatus,
  listUserDsarExports,
} from '@/lib/firestore'
import type {
  UserConsentRecord,
  DeletionStatusRecord,
  DsarExportRecord,
} from '@/types'

const MAX_HISTORY_LIMIT = 100
const DEFAULT_HISTORY_LIMIT = 20

function normalizeHistoryLimit(take: number): number {
  if (!Number.isFinite(take)) return DEFAULT_HISTORY_LIMIT
  const normalized = Math.trunc(take)
  if (normalized < 1) return 1
  return Math.min(normalized, MAX_HISTORY_LIMIT)
}

export interface ConsentHistoryEntry {
  id: string
  changedAt: number | null
  source?: string
  previous: Record<string, unknown>
  next: Record<string, unknown>
}

export interface PrivacyPanelData {
  consent: UserConsentRecord | null
  deletion: DeletionStatusRecord | null
  exports: DsarExportRecord[]
  consentHistory: ConsentHistoryEntry[]
}

export async function listConsentHistory(uid: string, take = DEFAULT_HISTORY_LIMIT): Promise<ConsentHistoryEntry[]> {
  const safeLimit = normalizeHistoryLimit(take)
  const ref = collection(db, `users/${uid}/privacy/consent/history`)
  const q = query(ref, orderBy('changedAt', 'desc'), limit(safeLimit))
  const snap = await getDocs(q)

  return snap.docs.map((docSnap) => {
    const data = docSnap.data() as Record<string, unknown>
    return {
      id: docSnap.id,
      changedAt: typeof data.changedAt === 'number' ? data.changedAt : null,
      source: typeof data.source === 'string' ? data.source : undefined,
      previous:
        typeof data.previous === 'object' && data.previous != null
          ? (data.previous as Record<string, unknown>)
          : {},
      next:
        typeof data.next === 'object' && data.next != null
          ? (data.next as Record<string, unknown>)
          : {},
    }
  })
}

export async function loadPrivacyPanelData(uid: string): Promise<PrivacyPanelData> {
  const [consent, deletion, exports, consentHistory] = await Promise.all([
    getUserConsentRecord(uid),
    getUserDeletionStatus(uid),
    listUserDsarExports(uid, DEFAULT_HISTORY_LIMIT),
    listConsentHistory(uid, DEFAULT_HISTORY_LIMIT),
  ])

  return {
    consent,
    deletion,
    exports,
    consentHistory,
  }
}

export function pendingCleanupSurfaces(deletion: DeletionStatusRecord | null): string[] {
  if (!deletion) return []
  const required = deletion.requiredClientSurfaces ?? []
  const cleanup = deletion.clientCleanup ?? {}

  return required.filter((surface) => cleanup[surface] == null)
}

export function deletionStatusLabel(deletion: DeletionStatusRecord | null): string {
  if (!deletion) return 'No deletion request found'

  if (deletion.status === 'verified_complete') {
    return 'Verified complete'
  }

  const pending = pendingCleanupSurfaces(deletion)
  if (pending.length > 0) {
    return `Pending cleanup: ${pending.join(', ')}`
  }

  return deletion.status
}

export async function requestDsarExport(format: 'json' | 'csv' = 'json'): Promise<string> {
  const functions = getFunctions(app)
  const callable = httpsCallable(functions, 'generateDataExport')
  const response = await callable({ format })
  const data = (response.data ?? {}) as Record<string, unknown>
  return typeof data.exportId === 'string' ? data.exportId : ''
}
