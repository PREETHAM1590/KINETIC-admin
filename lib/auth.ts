import {
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth'
import { auth } from './firebase'
import type { AdminUser, UserRole } from '@/types'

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

  return {
    uid: credential.user.uid,
    email: credential.user.email ?? '',
    role,
    gymId,
    displayName: credential.user.displayName ?? undefined,
  }
}

export async function signOut(): Promise<void> {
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
