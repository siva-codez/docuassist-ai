import { NextResponse } from "next/server";
import {
  createSessionToken,
  getSessionCookieAttributes,
} from "@/lib/auth/session";
import { LocalUserStore } from "@/lib/auth/user-store";
import { logger } from "@/lib/utils/logger";
import { apiRateLimiter } from "@/lib/utils/rate-limit";
import { registerSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for") ?? "local";
    const rate = apiRateLimiter.check(`register:${ip}`);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many registration attempts. Please try again later." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid registration input" },
        { status: 400 }
      );
    }

    const store = new LocalUserStore();
    const user = await store.createUser(parsed.data);
    const token = createSessionToken(user);
    const cookie = getSessionCookieAttributes();

    logger.info("User registered", { userId: user.id });

    const response = NextResponse.json({ user }, { status: 201 });
    response.cookies.set(cookie.name, token, {
      httpOnly: cookie.httpOnly,
      sameSite: cookie.sameSite,
      secure: cookie.secure,
      path: cookie.path,
      maxAge: cookie.maxAge,
    });
    return response;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Registration failed.";
    const status = message.includes("already exists") ? 409 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
