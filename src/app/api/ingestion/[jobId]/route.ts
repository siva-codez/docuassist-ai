import { NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/utils/auth";
import { assertSafePathSegment } from "@/lib/validation/schemas";
import { IngestionService } from "@/services/ingestion.service";

export async function GET(
  request: Request,
  context: { params: Promise<{ jobId: string }> }
) {
  try {
    const { jobId } = await context.params;
    const url = new URL(request.url);
    const documentId = url.searchParams.get("documentId") ?? "";

    const safeJobId = assertSafePathSegment(jobId, "jobId");
    const safeDocId = assertSafePathSegment(documentId, "documentId");
    const userId = getCurrentUserId(request);

    const service = new IngestionService();
    const job = await service.getJobStatus(userId, safeJobId, safeDocId);

    if (!job) {
      return NextResponse.json({ error: "Ingestion job not found." }, { status: 404 });
    }

    return NextResponse.json({ job }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Invalid ingestion job query." },
      { status: 400 }
    );
  }
}
