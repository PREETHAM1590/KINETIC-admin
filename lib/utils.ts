import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Safely convert a Firestore value (Timestamp, number, or undefined) to epoch
 * milliseconds.  Returns 0 when the input is missing or unrecognisable.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toMs(value: any): number {
  if (value == null) return 0
  if (typeof value === 'number') return value
  // Firestore Timestamp objects expose toMillis()
  if (typeof value?.toMillis === 'function') return value.toMillis()
  // Firestore Timestamp-like with seconds/nanoseconds
  if (typeof value?.seconds === 'number') return value.seconds * 1000
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

export function formatDate(ms: number): string {
  if (!ms) return '—'
  const d = new Date(ms)
  if (isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d)
}

export function formatTime(ms: number): string {
  if (!ms) return '—'
  const d = new Date(ms)
  if (isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(d)
}

export function daysUntil(ms: number): number {
  return Math.ceil((ms - Date.now()) / (1000 * 60 * 60 * 24))
}

export function daysSince(ms: number): number {
  return Math.floor((Date.now() - ms) / (1000 * 60 * 60 * 24))
}
