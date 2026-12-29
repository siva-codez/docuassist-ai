import crypto from "crypto";
import { getConfig } from "@/lib/config/env";
import { logger } from "@/lib/utils/logger";
import type { SessionPayload } from "./types";

export const SESSION_COOKIE_NAME = "documind_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

let ephemeralRuntimeSecret: string | null = null;

function getSessionSecret(): string {
  const cfg = getConfig();
  if (cfg.AUTH_SECRET && cfg.AUTH_SECRET.length >= 32) {
    return cfg.AUTH_SECRET;
  }

  if (!ephemeralRuntimeSecret) {
    ephemeralRuntimeSecret = crypto.randomBytes(32).toString("hex");
    if (cfg.APP_ENV === "production") {
      logger.warn(
        "AUTH_SECRET is not configured; using an ephemeral runtime secret. Set AUTH_SECRET (32+ chars) in production so visitor sessions persist across restarts."
      );
    }
  }
  return ephemeralRuntimeSecret;
}

function base64UrlEncode(input: Buffer | string): string {
  const buf = typeof input === "string" ? Buffer.from(input, "utf-8") : input;
  return buf.toString("base64url");
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, "base64url").toString("utf-8");
}

export function createVisitorSession(): {
  payload: SessionPayload;
  token: string;
} {
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    userId: `usr_${crypto.randomUUID()}`,
    iat: now,
    exp: now + SESSION_TTL_SECONDS,
  };

  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encodedPayload)
    .digest("base64url");

  return { payload, token: `${encodedPayload}.${signature}` };
}

export function verifySessionToken(token: string): SessionPayload | null {
  if (!token || !token.includes(".")) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encodedPayload)
    .digest("base64url");

  const a = Buffer.from(providedSig, "utf-8");
  const b = Buffer.from(expectedSig, "utf-8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(base64UrlDecode(encodedPayload)) as SessionPayload;
    const now = Math.floor(Date.now() / 1000);
    if (
      !parsed.userId ||
      !/^[a-zA-Z0-9_-]+$/.test(parsed.userId) ||
      typeof parsed.exp !== "number" ||
      parsed.exp <= now
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function extractSessionTokenFromRequest(request: Request): string | null {
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return null;

  const cookies = cookieHeader.split(";");
  for (const cookie of cookies) {
    const idx = cookie.indexOf("=");
    if (idx === -1) continue;
    const name = cookie.slice(0, idx).trim();
    if (name === SESSION_COOKIE_NAME) {
      return decodeURIComponent(cookie.slice(idx + 1).trim());
    }
  }
  return null;
}

export function getSessionCookieAttributes(maxAgeSeconds = SESSION_TTL_SECONDS) {
  const cfg = getConfig();
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: cfg.APP_ENV === "production",
    path: "/",
    maxAge: maxAgeSeconds,
  };
}
