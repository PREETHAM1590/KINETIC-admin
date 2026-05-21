const ALLOWED_PATH_PREFIXES = [
  "/dashboard",
  "/settings",
  "/gym",
  "/members",
  "/memberships",
  "/sessions",
  "/analytics",
  "/privacy",
  "/bookings",
  "/trainers",
  "/entry",
];

function isExternalLike(value: string): boolean {
  return /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(value) || value.startsWith("//") || value.startsWith("\\");
}

function hasEncodedSlashBypass(value: string): boolean {
  const lowered = value.toLowerCase();
  return lowered.includes("%2f") || lowered.includes("%5c") || value.includes("\\");
}

export function resolveNextPath(next: string | null | undefined): string {
  const trimmed = typeof next === "string" ? next.trim() : "";
  if (!trimmed) {
    return "/dashboard";
  }

  if (isExternalLike(trimmed)) {
    return "/dashboard";
  }

  if (!trimmed.startsWith("/")) {
    return "/dashboard";
  }

  if (hasEncodedSlashBypass(trimmed)) {
    return "/dashboard";
  }

  const pathname = trimmed.split("?")[0].split("#")[0];
  if (pathname === "/") {
    return "/";
  }

  const allowed = ALLOWED_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  return allowed ? trimmed : "/dashboard";
}

export function sanitizeRedirectUrl(next: string | null, appOrigin: string): string {
  if (!next) {
    return "/dashboard";
  }

  try {
    const parsed = new URL(next, appOrigin);
    if (parsed.origin !== appOrigin) {
      return "/dashboard";
    }
    return resolveNextPath(`${parsed.pathname}${parsed.search}${parsed.hash}`);
  } catch {
    return resolveNextPath(next);
  }
}

export function validatePostAuthRedirect(next: unknown): string {
  const nextStr = typeof next === "string" ? next : null;
  return resolveNextPath(nextStr);
}
