/**
 * Resolves the post-login redirect path from a raw `next` query param value.
 *
 * Only allows in-app same-origin routes to prevent open-redirect attacks:
 * - null / empty -> /dashboard
 * - external URL -> /dashboard  (e.g. http://evil.com)
 * - protocol-relative -> /dashboard  (e.g. //evil.com)
 * - slash/backslash encoded separators -> /dashboard
 * - valid in-app path → returned as-is
 */
const SAFE_DEFAULT_PATH = '/dashboard'
const INTERNAL_BASE_ORIGIN = 'https://kinetic.local'

function hasUnsafeSeparators(value: string): boolean {
  const lowered = value.toLowerCase()
  return value.includes('\\') || lowered.includes('%2f') || lowered.includes('%5c')
}

export function resolveNextPath(nextPath: string | null): string {
  if (!nextPath) return SAFE_DEFAULT_PATH

  const candidate = nextPath.trim()
  if (!candidate || hasUnsafeSeparators(candidate)) {
    return SAFE_DEFAULT_PATH
  }

  if (!candidate.startsWith('/')) {
    return SAFE_DEFAULT_PATH
  }

  let parsed: URL
  try {
    parsed = new URL(candidate, INTERNAL_BASE_ORIGIN)
  } catch {
    return SAFE_DEFAULT_PATH
  }

  if (parsed.origin !== INTERNAL_BASE_ORIGIN) {
    return SAFE_DEFAULT_PATH
  }

  const resolvedPath = `${parsed.pathname}${parsed.search}${parsed.hash}`
  if (!resolvedPath.startsWith('/') || resolvedPath.startsWith('//')) {
    return SAFE_DEFAULT_PATH
  }

  return resolvedPath
}
