import { getConfig } from "@/lib/config/env";

/**
 * Resolves the active user ID for the current request.
 *
 * SECURITY LIMITATION (Demo Mode):
 * In local/demo mode without an external identity provider (e.g., Amazon Cognito,
 * Auth0, or OIDC via ALB), requests are scoped to the configured DEMO_USER_ID.
 * Do not expose this unauthenticated pattern to the public internet in production.
 */
export function getCurrentUserId(request?: Request): string {
  const cfg = getConfig();
  const headerUser = request?.headers.get("x-demo-user-id")?.trim();
  if (
    cfg.APP_ENV === "test" &&
    headerUser &&
    /^[a-zA-Z0-9_-]+$/.test(headerUser)
  ) {
    return headerUser;
  }
  return cfg.DEMO_USER_ID;
}
