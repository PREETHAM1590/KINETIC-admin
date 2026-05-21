/**
 * tests/auth.test.ts
 *
 * Unit tests for lib/auth.ts — signIn, signOut, getAdminUser.
 *
 * Firebase Auth and the firebase singleton are fully mocked so no network
 * calls are made.  `global.fetch` is mocked to control the server-session
 * endpoints (/api/auth/session and /api/auth/signout).
 */

// ─── Mocks (hoisted before imports by Jest) ──────────────────────────────────

jest.mock('firebase/auth', () => ({
  signInWithEmailAndPassword: jest.fn(),
  signOut: jest.fn(),
  onAuthStateChanged: jest.fn(),
}))

jest.mock('@/lib/firebase', () => ({
  auth: {},
}))

// ─── Imports ──────────────────────────────────────────────────────────────────

import { signIn, signOut, getAdminUser } from '@/lib/auth'
import { signInWithEmailAndPassword, signOut as firebaseSignOut } from 'firebase/auth'
import type { User } from 'firebase/auth'

const mockSignInWithEmailAndPassword = signInWithEmailAndPassword as jest.MockedFunction<
  typeof signInWithEmailAndPassword
>
const mockFirebaseSignOut = firebaseSignOut as jest.MockedFunction<typeof firebaseSignOut>

// ─── Factories ────────────────────────────────────────────────────────────────

/** Build a minimal UserCredential-like object for signIn mocks. */
function makeCredential(claims: Record<string, unknown>) {
  return {
    user: {
      uid: 'uid-abc',
      email: 'test@gym.com',
      displayName: 'Test Owner',
      getIdTokenResult: jest.fn().mockResolvedValue({ claims }),
      getIdToken: jest.fn().mockResolvedValue('fake-firebase-id-token'),
    },
  }
}

/** Build a minimal Firebase User object for getAdminUser tests. */
function makeMockUser(
  claims: Record<string, unknown>,
  overrides: Partial<{ email: string | null; displayName: string | null }> = {}
): User {
  return {
    uid: 'uid-abc',
    email: overrides.email !== undefined ? overrides.email : 'test@gym.com',
    displayName: overrides.displayName !== undefined ? overrides.displayName : 'Test Owner',
    getIdTokenResult: jest.fn().mockResolvedValue({ claims }),
  } as unknown as User
}

// ─── signOut ──────────────────────────────────────────────────────────────────

describe('signOut', () => {
  beforeEach(() => {
    jest.resetAllMocks()
    global.fetch = jest.fn()
  })

  it('signOut_throws_when_clearServerSession_fails', async () => {
    ;(global.fetch as jest.Mock).mockResolvedValue({ ok: false, status: 500 })

    await expect(signOut()).rejects.toThrow('Failed to clear server session (500)')
    // Firebase signOut must NOT be called — aborting keeps the privileged server
    // session intact so the caller can display an error and let the user retry.
    expect(mockFirebaseSignOut).not.toHaveBeenCalled()
  })

  it('signOut_calls_firebaseSignOut_after_clearServerSession', async () => {
    const callOrder: string[] = []

    ;(global.fetch as jest.Mock).mockImplementation(() => {
      callOrder.push('clearServerSession')
      return Promise.resolve({ ok: true })
    })
    mockFirebaseSignOut.mockImplementation(async () => {
      callOrder.push('firebaseSignOut')
    })

    await signOut()

    // Order matters: the server cookie must be gone before the Firebase
    // client-side token is invalidated.
    expect(callOrder).toEqual(['clearServerSession', 'firebaseSignOut'])
  })

  it('completes without error when both steps succeed', async () => {
    ;(global.fetch as jest.Mock).mockResolvedValue({ ok: true })
    mockFirebaseSignOut.mockResolvedValue(undefined)

    await expect(signOut()).resolves.toBeUndefined()
    expect(global.fetch).toHaveBeenCalledWith('/api/auth/signout', { method: 'POST' })
    expect(mockFirebaseSignOut).toHaveBeenCalledTimes(1)
  })
})

// ─── signIn ───────────────────────────────────────────────────────────────────

describe('signIn', () => {
  beforeEach(() => {
    jest.resetAllMocks()
    // Default: both the Firebase call and the session exchange succeed.
    global.fetch = jest.fn().mockResolvedValue({ ok: true })
    mockFirebaseSignOut.mockResolvedValue(undefined)
  })

  it('signIn_throws_for_missing_role_claim', async () => {
    mockSignInWithEmailAndPassword.mockResolvedValue(
      makeCredential({ gymId: 'gym-1' }) as any // role intentionally omitted
    )

    await expect(signIn('test@gym.com', 'pass123')).rejects.toThrow(
      'does not have admin access'
    )
    // Must sign out of Firebase so the client is left in a clean state.
    expect(mockFirebaseSignOut).toHaveBeenCalled()
  })

  it('signIn_throws_for_missing_gymId_claim', async () => {
    mockSignInWithEmailAndPassword.mockResolvedValue(
      makeCredential({ role: 'owner' }) as any // gymId intentionally omitted
    )

    await expect(signIn('test@gym.com', 'pass123')).rejects.toThrow(
      'does not have admin access'
    )
    expect(mockFirebaseSignOut).toHaveBeenCalled()
  })

  it('signIn_throws_for_invalid_role', async () => {
    mockSignInWithEmailAndPassword.mockResolvedValue(
      makeCredential({ role: 'member', gymId: 'gym-1' }) as any
    )

    await expect(signIn('test@gym.com', 'pass123')).rejects.toThrow('invalid role')
    expect(mockFirebaseSignOut).toHaveBeenCalled()
  })

  it('signIn_returns_AdminUser_on_success (role=owner)', async () => {
    mockSignInWithEmailAndPassword.mockResolvedValue(
      makeCredential({ role: 'owner', gymId: 'gym-1' }) as any
    )

    const user = await signIn('test@gym.com', 'pass123')

    expect(user).toEqual({
      uid: 'uid-abc',
      email: 'test@gym.com',
      role: 'owner',
      gymId: 'gym-1',
      displayName: 'Test Owner',
    })
  })

  it('signIn_returns_AdminUser_on_success (role=manager)', async () => {
    mockSignInWithEmailAndPassword.mockResolvedValue(
      makeCredential({ role: 'manager', gymId: 'gym-2' }) as any
    )

    const user = await signIn('test@gym.com', 'pass123')

    expect(user.role).toBe('manager')
    expect(user.gymId).toBe('gym-2')
  })

  it('signIn_omits_displayName_when_firebase_returns_null', async () => {
    const cred = {
      user: {
        uid: 'uid-abc',
        email: 'test@gym.com',
        displayName: null,
        getIdTokenResult: jest
          .fn()
          .mockResolvedValue({ claims: { role: 'owner', gymId: 'g1' } }),
        getIdToken: jest.fn().mockResolvedValue('token'),
      },
    }
    mockSignInWithEmailAndPassword.mockResolvedValue(cred as any)

    const user = await signIn('test@gym.com', 'pass123')

    expect(user.displayName).toBeUndefined()
  })

  it('signIn_throws_and_signs_out_when_server_session_exchange_fails', async () => {
    mockSignInWithEmailAndPassword.mockResolvedValue(
      makeCredential({ role: 'owner', gymId: 'gym-1' }) as any
    )
    ;(global.fetch as jest.Mock).mockResolvedValue({ ok: false, status: 503 })

    await expect(signIn('test@gym.com', 'pass123')).rejects.toThrow(
      'server session creation failed'
    )
    expect(mockFirebaseSignOut).toHaveBeenCalled()
  })
})

// ─── getAdminUser ─────────────────────────────────────────────────────────────

describe('getAdminUser', () => {
  it('returns null when role claim is missing', async () => {
    const user = makeMockUser({ gymId: 'gym-1' })
    expect(await getAdminUser(user)).toBeNull()
  })

  it('returns null when gymId claim is missing', async () => {
    const user = makeMockUser({ role: 'owner' })
    expect(await getAdminUser(user)).toBeNull()
  })

  it('returns null for role=member', async () => {
    const user = makeMockUser({ role: 'member', gymId: 'gym-1' })
    expect(await getAdminUser(user)).toBeNull()
  })

  it('returns AdminUser for valid owner', async () => {
    const user = makeMockUser({ role: 'owner', gymId: 'gym-1' })
    const result = await getAdminUser(user)

    expect(result).toEqual({
      uid: 'uid-abc',
      email: 'test@gym.com',
      role: 'owner',
      gymId: 'gym-1',
      displayName: 'Test Owner',
    })
  })

  it('returns AdminUser for valid manager', async () => {
    const user = makeMockUser({ role: 'manager', gymId: 'gym-2' })
    const result = await getAdminUser(user)

    expect(result?.role).toBe('manager')
    expect(result?.gymId).toBe('gym-2')
  })

  it('returns undefined displayName when firebase displayName is null', async () => {
    const user = makeMockUser({ role: 'owner', gymId: 'gym-1' }, { displayName: null })
    const result = await getAdminUser(user)

    expect(result?.displayName).toBeUndefined()
  })

  it('returns empty string email when firebase email is null', async () => {
    const user = makeMockUser({ role: 'owner', gymId: 'gym-1' }, { email: null })
    const result = await getAdminUser(user)

    expect(result?.email).toBe('')
  })
})
