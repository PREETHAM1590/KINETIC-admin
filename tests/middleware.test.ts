/**
 * tests/middleware.test.ts
 *
 * Unit tests for middleware.ts — route protection and CSP header injection.
 *
 * `verifySessionToken` is mocked so each test fully controls the auth outcome
 * without needing a real JWT or SESSION_SECRET.  `NextRequest` from next/server
 * is used directly because it is built on the standard Web `Request` API
 * available in Node.js 18+.
 */

// ─── Mocks (hoisted before imports by Jest) ──────────────────────────────────

jest.mock('@/lib/session', () => ({
  SESSION_COOKIE: '__kinetic_session',
  verifySessionToken: jest.fn(),
}))

// ─── Imports ──────────────────────────────────────────────────────────────────

import { middleware } from '@/middleware'
import { NextRequest } from 'next/server'
import { verifySessionToken } from '@/lib/session'
import type { SessionPayload } from '@/lib/session'

const mockVerify = verifySessionToken as jest.MockedFunction<typeof verifySessionToken>

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Create a NextRequest targeting the given path, optionally with a session cookie. */
function makeRequest(path: string, sessionValue?: string): NextRequest {
  const url = `http://localhost${path}`
  const headers: Record<string, string> = {}
  if (sessionValue !== undefined) {
    headers['cookie'] = `__kinetic_session=${sessionValue}`
  }
  return new NextRequest(url, { headers })
}

const ownerSession: SessionPayload = { uid: 'uid-1', role: 'owner', gymId: 'gym-1' }
const managerSession: SessionPayload = { uid: 'uid-2', role: 'manager', gymId: 'gym-1' }

// ─── Route protection ─────────────────────────────────────────────────────────

describe('middleware — route protection', () => {
  beforeEach(() => jest.clearAllMocks())

  it('middleware_redirects_unauthenticated_to_login', async () => {
    mockVerify.mockResolvedValue(null)
    const req = makeRequest('/dashboard')
    const res = await middleware(req)

    // Next.js NextResponse.redirect uses 307 by default.
    expect(res.status).toBe(307)
    const location = res.headers.get('location')
    expect(location).toContain('/login')
  })

  it('middleware_preserves_next_param_in_redirect', async () => {
    mockVerify.mockResolvedValue(null)

    // Attempt to access a deep protected route.
    const req = makeRequest('/bookings')
    const res = await middleware(req)

    const location = res.headers.get('location') ?? ''
    // The original path must appear encoded in the `next` query parameter so
    // the login page can redirect the user back after they authenticate.
    expect(location).toContain('next=%2Fbookings')
  })

  it('middleware_allows_authenticated_requests_through', async () => {
    mockVerify.mockResolvedValue(ownerSession)
    const req = makeRequest('/dashboard', 'valid-token')
    const res = await middleware(req)

    // A pass-through response has no Location header.
    expect(res.headers.has('location')).toBe(false)
    expect(res.status).toBe(200)
  })

  it('middleware_blocks_manager_from_settings', async () => {
    mockVerify.mockResolvedValue(managerSession)
    const req = makeRequest('/settings', 'manager-token')
    const res = await middleware(req)

    expect(res.status).toBe(307)
    const location = res.headers.get('location') ?? ''
    expect(location).toContain('/dashboard')
    // Must NOT redirect to login — manager is authenticated but unauthorised.
    expect(location).not.toContain('/login')
  })

  it('owner is allowed to access /settings', async () => {
    mockVerify.mockResolvedValue(ownerSession)
    const req = makeRequest('/settings', 'owner-token')
    const res = await middleware(req)

    expect(res.headers.has('location')).toBe(false)
    expect(res.status).toBe(200)
  })

  it('unauthenticated request to /settings redirects to /login with next param', async () => {
    mockVerify.mockResolvedValue(null)
    const req = makeRequest('/settings')
    const res = await middleware(req)

    expect(res.status).toBe(307)
    const location = res.headers.get('location') ?? ''
    expect(location).toContain('/login')
    expect(location).toContain('next=%2Fsettings')
  })

  it('non-protected paths pass through without verifying the session', async () => {
    const req = makeRequest('/login')
    const res = await middleware(req)

    // verifySessionToken must never be called for public routes.
    expect(mockVerify).not.toHaveBeenCalled()
    expect(res.headers.has('location')).toBe(false)
  })

  it('sub-paths of protected routes are also protected', async () => {
    mockVerify.mockResolvedValue(null)
    const req = makeRequest('/memberships/123/edit')
    const res = await middleware(req)

    expect(res.status).toBe(307)
    const location = res.headers.get('location') ?? ''
    expect(location).toContain('/login')
    expect(location).toContain('next=%2Fmemberships%2F123%2Fedit')
  })
})

// ─── Content Security Policy ──────────────────────────────────────────────────

describe('middleware — CSP header', () => {
  beforeEach(() => jest.clearAllMocks())

  it('middleware_sets_csp_header_with_nonce on authenticated response', async () => {
    mockVerify.mockResolvedValue(ownerSession)
    const req = makeRequest('/dashboard', 'valid-token')
    const res = await middleware(req)

    const csp = res.headers.get('content-security-policy')
    expect(csp).toBeTruthy()
    // The nonce directive must be present in both script-src and style-src.
    expect(csp).toMatch(/nonce-/)
  })

  it('middleware_csp_does_not_contain_unsafe_inline on authenticated response', async () => {
    mockVerify.mockResolvedValue(ownerSession)
    const req = makeRequest('/dashboard', 'valid-token')
    const res = await middleware(req)

    const csp = res.headers.get('content-security-policy') ?? ''
    expect(csp).not.toContain("'unsafe-inline'")
  })

  it('middleware_sets_csp_header_with_nonce on redirect response', async () => {
    mockVerify.mockResolvedValue(null)
    const req = makeRequest('/dashboard')
    const res = await middleware(req)

    const csp = res.headers.get('content-security-policy')
    expect(csp).toBeTruthy()
    expect(csp).toMatch(/nonce-/)
  })

  it('middleware_csp_does_not_contain_unsafe_inline on redirect response', async () => {
    mockVerify.mockResolvedValue(null)
    const req = makeRequest('/dashboard')
    const res = await middleware(req)

    const csp = res.headers.get('content-security-policy') ?? ''
    expect(csp).not.toContain("'unsafe-inline'")
  })

  it('nonce is different for every request (cryptographically random)', async () => {
    mockVerify.mockResolvedValue(ownerSession)

    const csp1 = (await middleware(makeRequest('/dashboard', 't'))).headers.get(
      'content-security-policy'
    )
    const csp2 = (await middleware(makeRequest('/dashboard', 't'))).headers.get(
      'content-security-policy'
    )

    // Extract the nonce values from both CSP strings.
    const extractNonce = (csp: string | null) => csp?.match(/nonce-([^']+)/)?.[1] ?? ''
    expect(extractNonce(csp1)).not.toBe('')
    expect(extractNonce(csp1)).not.toBe(extractNonce(csp2))
  })

  it('CSP default-src is set to self', async () => {
    mockVerify.mockResolvedValue(ownerSession)
    const req = makeRequest('/dashboard', 'valid-token')
    const res = await middleware(req)

    const csp = res.headers.get('content-security-policy') ?? ''
    expect(csp).toContain("default-src 'self'")
  })

  it('CSP has frame-ancestors none (clickjacking protection)', async () => {
    mockVerify.mockResolvedValue(ownerSession)
    const req = makeRequest('/dashboard', 'valid-token')
    const res = await middleware(req)

    const csp = res.headers.get('content-security-policy') ?? ''
    expect(csp).toContain("frame-ancestors 'none'")
  })
})
