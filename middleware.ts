import { NextRequest, NextResponse } from 'next/server'
import { verifySessionToken, SESSION_COOKIE } from '@/lib/session'

// Dashboard route segments that require authentication
const PROTECTED_PATHS = [
  '/dashboard',
  '/memberships',
  '/bookings',
  '/trainers',
  '/services',
  '/analytics',
  '/entry',
  '/settings',
]

function buildCsp(nonce: string): string {
  return [
    "default-src 'self'",
    // nonce covers Next.js inline hydration scripts; unsafe-inline removed
    `script-src 'self' 'nonce-${nonce}' https://apis.google.com`,
    // nonce covers both inline scripts and inline styles; unsafe-inline removed for CSP compliance
    `style-src 'self' 'nonce-${nonce}' https://fonts.googleapis.com`,
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: https:",
    "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com wss://*.firebaseio.com https://firestore.googleapis.com https://identitytoolkit.googleapis.com https://*.cloudfunctions.net",
    "frame-ancestors 'none'",
  ].join('; ')
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl

  // Generate a cryptographically random nonce for this response
  const nonce = btoa(crypto.randomUUID())
  const csp = buildCsp(nonce)

  const isProtected = PROTECTED_PATHS.some(
    (p) => pathname === p || pathname.startsWith(p + '/')
  )

  if (isProtected) {
    const sessionCookie = req.cookies.get(SESSION_COOKIE)
    const session = sessionCookie ? await verifySessionToken(sessionCookie.value) : null

    if (!session) {
      const loginUrl = new URL('/login', req.url)
      loginUrl.searchParams.set('next', pathname)
      const redirect = NextResponse.redirect(loginUrl)
      redirect.headers.set('content-security-policy', csp)
      return redirect
    }

    // Owner-only guard: /settings is restricted to owners
    if (pathname.startsWith('/settings') && session.role !== 'owner') {
      const redirect = NextResponse.redirect(new URL('/dashboard', req.url))
      redirect.headers.set('content-security-policy', csp)
      return redirect
    }
  }

  // Pass nonce to layout/pages via request header (read server-side via next/headers)
  const requestHeaders = new Headers(req.headers)
  requestHeaders.set('x-nonce', nonce)

  const response = NextResponse.next({ request: { headers: requestHeaders } })
  response.headers.set('content-security-policy', csp)
  // Preserve the other security headers from next.config.ts
  return response
}

export const config = {
  matcher: [
    // Match all routes except static assets and Next.js internals
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}


