import { NextRequest, NextResponse } from 'next/server'
import { jwtVerify, createRemoteJWKSet } from 'jose'
import { createSessionToken, SESSION_COOKIE, SESSION_COOKIE_OPTIONS } from '@/lib/session'

// Google's public JWKS for Firebase Auth ID token verification
const FIREBASE_JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
)

const FIREBASE_PROJECT_ID = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null)
  const idToken: unknown = body?.idToken

  if (typeof idToken !== 'string' || !idToken) {
    return NextResponse.json({ error: 'idToken required' }, { status: 400 })
  }

  if (!FIREBASE_PROJECT_ID) {
    return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
  }

  let uid: string
  let role: string
  let gymId: string

  try {
    const { payload } = await jwtVerify(idToken, FIREBASE_JWKS, {
      issuer: `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`,
      audience: FIREBASE_PROJECT_ID,
    })

    uid = payload.sub ?? payload.uid as string
    const claims = payload as Record<string, unknown>
    role = claims['role'] as string
    gymId = claims['gymId'] as string

    if (!uid || typeof uid !== 'string') {
      return NextResponse.json({ error: 'Invalid token: missing uid' }, { status: 401 })
    }
    if (role !== 'owner' && role !== 'manager') {
      return NextResponse.json({ error: 'Unauthorized: insufficient role' }, { status: 403 })
    }
    if (!gymId || typeof gymId !== 'string') {
      return NextResponse.json({ error: 'Unauthorized: missing gymId claim' }, { status: 403 })
    }
  } catch {
    return NextResponse.json({ error: 'Invalid or expired token' }, { status: 401 })
  }

  const sessionToken = await createSessionToken({ uid, role, gymId })

  const response = NextResponse.json({ ok: true })
  response.cookies.set(SESSION_COOKIE, sessionToken, SESSION_COOKIE_OPTIONS)
  return response
}
