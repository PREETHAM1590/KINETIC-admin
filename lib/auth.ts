import {
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth'
import { auth } from './firebase'
import type { AdminUser, UserRole } from '@/types'

async function exchangeTokenForSession(idToken: string): Promise<void> {
  const res = await fetch('/api/auth/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken }),
  })
  if (!res.ok) {
    throw new Error('Failed to create server session')
  }
}

async function clearServerSession(): Promise<void> {
  const res = await fetch('/api/auth/signout', { method: 'POST' })
  if (!res.ok) {
    throw new Error(`Failed to clear server session (${res.status})`)
  }
}

export async function signIn(email: string, password: string): Promise<AdminUser> {
  const credential = await signInWithEmailAndPassword(auth, email, password)
  const tokenResult = await credential.user.getIdTokenResult()

  const role = tokenResult.claims['role'] as UserRole | undefined
  const gymId = tokenResult.claims['gymId'] as string | undefined

  if (!role || !gymId) {
    await firebaseSignOut(auth)
    throw new Error('Unauthorized: account does not have admin access')
  }

  if (role !== 'owner' && role !== 'manager') {
    await firebaseSignOut(auth)
    throw new Error('Unauthorized: invalid role')
  }

  // Exchange Firebase ID token for a server-side session cookie so middleware
  // can enforce route protection without relying on client-side state.
  const idToken = await credential.user.getIdToken()
  try {
    await exchangeTokenForSession(idToken)
  } catch {
    await firebaseSignOut(auth)
    throw new Error('Sign-in succeeded but server session creation failed')
  }

  return {
    uid: credential.user.uid,
    email: credential.user.email ?? '',
    role,
    gymId,
    displayName: credential.user.displayName ?? undefined,
  }
}

export async function signOut(): Promise<void> {
  // Clear the server session cookie first. If this fails, abort — the user
  // would believe they are signed out while the privileged session persists.
  await clearServerSession()
  await firebaseSignOut(auth)
}

export function onAuthChange(callback: (user: User | null) => void) {
  return onAuthStateChanged(auth, callback)
}

export async function getAdminUser(user: User): Promise<AdminUser | null> {
  const tokenResult = await user.getIdTokenResult(true)
  const role = tokenResult.claims['role'] as UserRole | undefined
  const gymId = tokenResult.claims['gymId'] as string | undefined

  if (!role || !gymId) return null
  if (role !== 'owner' && role !== 'manager') return null

  return {
    uid: user.uid,
    email: user.email ?? '',
    role,
    gymId,
    displayName: user.displayName ?? undefined,
  }
}
