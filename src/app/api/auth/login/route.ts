import { NextResponse } from "next/server";
import {
  createSessionToken,
  getSessionCookieAttributes,
} from "@/lib/auth/session";
import { LocalUserStore } from "@/lib/auth/user-store";
import { logger } from "@/lib/utils/logger";
import { apiRateLimiter } from "@/lib/utils/rate-limit";
import { loginSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for") ?? "local";
    const rate = apiRateLimiter.check(`login:${ip}`);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please try again later." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid credentials" },
        { status: 400 }
      );
    }

    const store = new LocalUserStore();
    const user = await store.verifyCredentials(
      parsed.data.email,
      parsed.data.password
    );
    if (!user) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const token = createSessionToken(user);
    const cookie = getSessionCookieAttributes();

    logger.info("User signed in", { userId: user.id });

    const response = NextResponse.json({ user }, { status: 200 });
    response.cookies.set(cookie.name, token, {
      httpOnly: cookie.httpOnly,
      sameSite: cookie.sameSite,
      secure: cookie.secure,
      path: cookie.path,
      maxAge: cookie.maxAge,
    });
    return response;
  } catch (error) {
    logger.error("Login error", { error });
    return NextResponse.json(
      { error: "Unable to sign in." },
      { status: 500 }
    );
  }
}
