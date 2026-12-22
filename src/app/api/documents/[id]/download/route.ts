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
    const url = new URL(request.url);
    const preview = url.searchParams.get("preview") === "1";

    const service = new DocumentService();
    const result = await service.downloadDocument(user.userId, safeId);
    if (!result) {
      return NextResponse.json({ error: "Document not found." }, { status: 404 });
    }

    const dispositionType = preview ? "inline" : "attachment";
    return new NextResponse(new Uint8Array(result.buffer), {
      status: 200,
      headers: {
        "Content-Type": result.record.mimeType || "application/octet-stream",
        "Content-Disposition": `${dispositionType}; filename="${result.record.fileName}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    logger.error("Failed to download document", { error });
    return NextResponse.json(
      { error: "Unable to download document." },
      { status: 400 }
    );
  }
}
