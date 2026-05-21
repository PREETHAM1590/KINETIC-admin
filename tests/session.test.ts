/**
 * tests/session.test.ts
 *
 * Unit / integration tests for lib/session.ts.
 *
 * Uses the real `jose` library (no mocks) so we validate that JWT creation
 * and verification work correctly end-to-end.  Only the SESSION_SECRET
 * environment variable is injected — no network access is needed.
 */

import { SignJWT } from 'jose'
import {
  createSessionToken,
  verifySessionToken,
  SessionPayload,
  SESSION_COOKIE_OPTIONS,
} from '@/lib/session'

const TEST_SECRET = 'test-secret-that-is-exactly-32-chars-!!'

function setNodeEnv(value: string | undefined): void {
  ;(process.env as Record<string, string | undefined>).NODE_ENV = value
}

// Helper: encode the secret the same way session.ts does.
function encodeSecret(secret: string): Uint8Array {
  return new TextEncoder().encode(secret)
}

beforeAll(() => {
  process.env.SESSION_SECRET = TEST_SECRET
})

afterAll(() => {
  delete process.env.SESSION_SECRET
})

// ─── createSessionToken / verifySessionToken ─────────────────────────────────

describe('createSessionToken and verifySessionToken', () => {
  it('createSessionToken_and_verifySessionToken_roundtrip', async () => {
    const payload: SessionPayload = { uid: 'user-1', role: 'owner', gymId: 'gym-1' }

    const token = await createSessionToken(payload)
    const result = await verifySessionToken(token)

    expect(result).toEqual(payload)
  })

  it('round-trip works for manager role too', async () => {
    const payload: SessionPayload = { uid: 'mgr-99', role: 'manager', gymId: 'gym-2' }

    const token = await createSessionToken(payload)
    const result = await verifySessionToken(token)

    expect(result).toEqual(payload)
  })

  it('verifySessionToken_rejects_expired_token', async () => {
    // Build a token that was already expired 1 second ago.
    const expiredToken = await new SignJWT({ uid: 'u1', role: 'owner', gymId: 'g1' })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime('-1s')
      .sign(encodeSecret(TEST_SECRET))

    const result = await verifySessionToken(expiredToken)

    expect(result).toBeNull()
  })

  it('verifySessionToken_rejects_tampered_token', async () => {
    const payload: SessionPayload = { uid: 'user-1', role: 'owner', gymId: 'gym-1' }
    const token = await createSessionToken(payload)

    // Replace the payload section (middle part of a JWT) with an attacker
    // controlled value while keeping the original header and signature.
    const [header, , signature] = token.split('.')
    const attackerClaims = { uid: 'hacker', role: 'owner', gymId: 'gym-stolen' }
    const fakePart = Buffer.from(JSON.stringify(attackerClaims)).toString('base64url')
    const tamperedToken = `${header}.${fakePart}.${signature}`

    const result = await verifySessionToken(tamperedToken)

    expect(result).toBeNull()
  })

  it('verifySessionToken returns null for a completely invalid string', async () => {
    expect(await verifySessionToken('not.a.jwt')).toBeNull()
  })

  it('verifySessionToken returns null for an empty string', async () => {
    expect(await verifySessionToken('')).toBeNull()
  })
})

// ─── verifySessionToken — payload shape validation ────────────────────────────

describe('verifySessionToken — payload validation', () => {
  it('returns null when uid field is missing from payload', async () => {
    const token = await new SignJWT({ role: 'owner', gymId: 'g1' })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime('8h')
      .sign(encodeSecret(TEST_SECRET))

    expect(await verifySessionToken(token)).toBeNull()
  })

  it('returns null when role is not owner or manager', async () => {
    const token = await new SignJWT({ uid: 'u1', role: 'member', gymId: 'g1' })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime('8h')
      .sign(encodeSecret(TEST_SECRET))

    expect(await verifySessionToken(token)).toBeNull()
  })

  it('returns null when gymId is missing from payload', async () => {
    const token = await new SignJWT({ uid: 'u1', role: 'owner' })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime('8h')
      .sign(encodeSecret(TEST_SECRET))

    expect(await verifySessionToken(token)).toBeNull()
  })

  it('returns null when token is signed with a different secret', async () => {
    const otherSecret = 'wrong-secret-but-also-at-least-32-chars!'
    const token = await new SignJWT({ uid: 'u1', role: 'owner', gymId: 'g1' })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime('8h')
      .sign(encodeSecret(otherSecret))

    expect(await verifySessionToken(token)).toBeNull()
  })
})

// ─── getSecret validation ─────────────────────────────────────────────────────

describe('SESSION_SECRET validation', () => {
  afterEach(() => {
    // Restore test secret so other test suites are not affected.
    process.env.SESSION_SECRET = TEST_SECRET
  })

  it('throws when SESSION_SECRET is not set', async () => {
    delete process.env.SESSION_SECRET

    await expect(createSessionToken({ uid: 'u', role: 'owner', gymId: 'g' })).rejects.toThrow(
      'SESSION_SECRET'
    )
  })

  it('throws when SESSION_SECRET is shorter than 32 characters', async () => {
    process.env.SESSION_SECRET = 'short'

    await expect(createSessionToken({ uid: 'u', role: 'owner', gymId: 'g' })).rejects.toThrow(
      'SESSION_SECRET'
    )
  })
})

describe('SESSION_COOKIE_OPTIONS', () => {
  it('keeps security-focused defaults', () => {
    expect(SESSION_COOKIE_OPTIONS.httpOnly).toBe(true)
    expect(SESSION_COOKIE_OPTIONS.path).toBe('/')
    expect(SESSION_COOKIE_OPTIONS.sameSite).toBe('lax')
  })

  it('uses secure cookies in production and non-secure outside production', async () => {
    const originalNodeEnv = process.env.NODE_ENV

    setNodeEnv('production')
    jest.resetModules()
    const prodSession = await import('@/lib/session')
    expect(prodSession.SESSION_COOKIE_OPTIONS.secure).toBe(true)

    setNodeEnv('test')
    jest.resetModules()
    const testSession = await import('@/lib/session')
    expect(testSession.SESSION_COOKIE_OPTIONS.secure).toBe(false)

    setNodeEnv(originalNodeEnv)
  })
})


