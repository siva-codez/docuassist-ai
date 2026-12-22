import { NextResponse } from "next/server";
import { getSessionCookieAttributes } from "@/lib/auth/session";

export async function POST() {
  const cookie = getSessionCookieAttributes(0);
  const response = NextResponse.json({ loggedOut: true }, { status: 200 });
  response.cookies.set(cookie.name, "", {
    httpOnly: cookie.httpOnly,
    sameSite: cookie.sameSite,
    secure: cookie.secure,
    path: cookie.path,
    maxAge: 0,
  });
  return response;
}
