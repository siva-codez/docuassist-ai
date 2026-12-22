import { NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/utils/auth";
import { logger } from "@/lib/utils/logger";
import { apiRateLimiter } from "@/lib/utils/rate-limit";
import { chatRequestSchema } from "@/lib/validation/schemas";
import { ChatService } from "@/services/chat.service";

export async function POST(request: Request) {
  try {
    const userId = getCurrentUserId(request);
    const rate = apiRateLimiter.check(`chat:${userId}`);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Rate limit exceeded. Please wait before sending more questions." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = chatRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid chat request" },
        { status: 400 }
      );
    }

    const service = new ChatService();
    const message = await service.askQuestion({
      userId,
      question: parsed.data.question,
      history: parsed.data.history,
      documentIds: parsed.data.documentIds,
    });

    return NextResponse.json({ message }, { status: 200 });
  } catch (error) {
    logger.error("Chat API error", { error });
    return NextResponse.json(
      { error: "Failed to generate response." },
      { status: 500 }
    );
  }
}
