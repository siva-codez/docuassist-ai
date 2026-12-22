import { NextResponse } from "next/server";
import { requireAuthenticatedUser, UnauthorizedError } from "@/lib/utils/auth";
import { logger } from "@/lib/utils/logger";
import {
  assertSafePathSegment,
  ingestionTriggerSchema,
} from "@/lib/validation/schemas";
import { IngestionService } from "@/services/ingestion.service";

export async function POST(request: Request) {
  try {
    const user = requireAuthenticatedUser(request);
    const body = await request.json();
    const parsed = ingestionTriggerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
        { status: 400 }
      );
    }

    const safeDocId = assertSafePathSegment(parsed.data.documentId, "documentId");
    const service = new IngestionService();
    const result = await service.reindexDocument(user.userId, safeDocId);

    if (!result) {
      return NextResponse.json({ error: "Document not found." }, { status: 404 });
    }

    return NextResponse.json({ job: result }, { status: 200 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    logger.error("Ingestion trigger failed", { error });
    return NextResponse.json(
      { error: "Unable to trigger ingestion." },
      { status: 500 }
    );
  }
}
