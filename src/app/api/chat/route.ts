import { NextResponse } from "next/server";
import {
  attachVisitorCookie,
  resolveOrCreateVisitorSession,
} from "@/lib/utils/auth";
import { logger } from "@/lib/utils/logger";
import { apiRateLimiter } from "@/lib/utils/rate-limit";
import { chatRequestSchema } from "@/lib/validation/schemas";
import { ChatService } from "@/services/chat.service";
import { DocumentService } from "@/services/document.service";

export async function POST(request: Request) {
  try {
    const { session, newToken } = resolveOrCreateVisitorSession(request);
    const rate = apiRateLimiter.check(`chat:${session.userId}`);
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

    let scopedDocumentIds = parsed.data.documentIds;
    if (scopedDocumentIds && scopedDocumentIds.length > 0) {
      const docService = new DocumentService();
      const ownedDocs = await docService.listDocuments(session.userId);
      const ownedSet = new Set(ownedDocs.map((d) => d.id));
      const unauthorized = scopedDocumentIds.some((id) => !ownedSet.has(id));
      if (unauthorized) {
        return NextResponse.json(
          { error: "One or more selected documents were not found." },
          { status: 404 }
        );
      }
      scopedDocumentIds = scopedDocumentIds.filter((id) => ownedSet.has(id));
    }

    const service = new ChatService();
    const message = await service.askQuestion({
      userId: session.userId,
      question: parsed.data.question,
      history: parsed.data.history,
      documentIds: scopedDocumentIds,
    });

    const res = NextResponse.json({ message }, { status: 200 });
    return attachVisitorCookie(res, newToken);
  } catch (error) {
    logger.error("Chat API error", { error });
    return NextResponse.json(
      { error: "Failed to generate response." },
      { status: 500 }
    );
  }
}
