import { SignJWT, jwtVerify } from 'jose'

export const SESSION_COOKIE = '__kinetic_session'
const SESSION_DURATION_SECS = 60 * 60 * 8 // 8 hours

function getSecret(): Uint8Array {
  const raw = process.env.SESSION_SECRET
  if (!raw || raw.length < 32) {
    throw new Error('SESSION_SECRET env var must be set to at least 32 characters')
  }
  return new TextEncoder().encode(raw)
}

export interface SessionPayload {
  uid: string
  role: string
  gymId: string
}

export async function createSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECS}s`)
    .sign(getSecret())
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret())
    const { uid, role, gymId } = payload as Record<string, unknown>
    if (typeof uid !== 'string' || typeof role !== 'string' || typeof gymId !== 'string') {
      return null
    }
    if (role !== 'owner' && role !== 'manager') return null
    return { uid, role, gymId }
  } catch {
    return null
  }
}

export const SESSION_COOKIE_OPTIONS = Object.freeze({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  maxAge: SESSION_DURATION_SECS,
  path: '/',
})
