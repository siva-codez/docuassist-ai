import type { NextResponse } from "next/server";
import {
  createVisitorSession,
  extractSessionTokenFromRequest,
  getSessionCookieAttributes,
  verifySessionToken,
} from "@/lib/auth/session";
import type { SessionPayload } from "@/lib/auth/types";

export class UnauthorizedError extends Error {
  readonly status = 401;
  constructor(message = "Valid session required.") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

/**
 * Verifies an existing signed HttpOnly visitor session cookie.
 * Never trusts frontend-supplied user IDs, headers, query params, or localStorage.
 */
export function getAuthenticatedUser(request: Request): SessionPayload | null {
  const token = extractSessionTokenFromRequest(request);
  if (!token) return null;
  return verifySessionToken(token);
}

/**
 * Requires an existing valid signed session cookie (returns 401 if missing/forged).
 */
export function requireAuthenticatedUser(request: Request): SessionPayload {
  const session = getAuthenticatedUser(request);
  if (!session) {
    throw new UnauthorizedError("Session missing or invalid.");
  }
  return session;
}

/**
 * Resolves the visitor's verified session or provisions a new isolated visitor session
 * with a unique server-generated userId and signed HttpOnly cookie.
 */
export function resolveOrCreateVisitorSession(request: Request): {
  session: SessionPayload;
  newToken?: string;
} {
  const existing = getAuthenticatedUser(request);
  if (existing) {
    return { session: existing };
  }
  const created = createVisitorSession();
  return { session: created.payload, newToken: created.token };
}

export function attachVisitorCookie(
  response: NextResponse,
  token?: string
): NextResponse {
  if (!token) return response;
  const cookie = getSessionCookieAttributes();
  response.cookies.set(cookie.name, token, {
    httpOnly: cookie.httpOnly,
    sameSite: cookie.sameSite,
    secure: cookie.secure,
    path: cookie.path,
    maxAge: cookie.maxAge,
  });
  return response;
}
