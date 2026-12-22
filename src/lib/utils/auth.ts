import {
  extractSessionTokenFromRequest,
  verifySessionToken,
} from "@/lib/auth/session";
import type { SessionPayload } from "@/lib/auth/types";

export class UnauthorizedError extends Error {
  readonly status = 401;
  constructor(message = "Authentication required.") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

/**
 * Verifies the signed HttpOnly session cookie on the incoming request.
 * Never trusts frontend-supplied user IDs, headers, query params, or localStorage.
 */
export function getAuthenticatedUser(request: Request): SessionPayload | null {
  const token = extractSessionTokenFromRequest(request);
  if (!token) return null;
  return verifySessionToken(token);
}

/**
 * Requires an authenticated server-side session and returns the verified user payload.
 * Throws UnauthorizedError (401) if unauthenticated or expired.
 */
export function requireAuthenticatedUser(request: Request): SessionPayload {
  const session = getAuthenticatedUser(request);
  if (!session) {
    throw new UnauthorizedError("Authentication required. Please sign in.");
  }
  return session;
}
