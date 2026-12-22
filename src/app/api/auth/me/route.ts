import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/utils/auth";

export async function GET(request: Request) {
  const session = getAuthenticatedUser(request);
  if (!session) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  return NextResponse.json(
    {
      user: {
        id: session.userId,
        email: session.email,
        name: session.name,
      },
    },
    { status: 200 }
  );
}
