import { NextResponse } from "next/server";
import { requireAuthenticatedUser, UnauthorizedError } from "@/lib/utils/auth";
import { logger } from "@/lib/utils/logger";
import { assertSafePathSegment } from "@/lib/validation/schemas";
import { DocumentService } from "@/services/document.service";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = requireAuthenticatedUser(request);
    const { id } = await context.params;
    const safeId = assertSafePathSegment(id, "documentId");
    const service = new DocumentService();
    const doc = await service.getDocument(user.userId, safeId);

    if (!doc) {
      return NextResponse.json({ error: "Document not found." }, { status: 404 });
    }

    return NextResponse.json({ document: doc }, { status: 200 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    logger.error("Failed to fetch document", { error });
    return NextResponse.json(
      { error: "Invalid document request." },
      { status: 400 }
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = requireAuthenticatedUser(request);
    const { id } = await context.params;
    const safeId = assertSafePathSegment(id, "documentId");
    const service = new DocumentService();
    const deleted = await service.deleteDocument(user.userId, safeId);

    if (!deleted) {
      return NextResponse.json({ error: "Document not found." }, { status: 404 });
    }

    return NextResponse.json({ deleted: true, id: safeId }, { status: 200 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    logger.error("Failed to delete document", { error });
    return NextResponse.json(
      { error: "Unable to delete document." },
      { status: 400 }
    );
  }
}
