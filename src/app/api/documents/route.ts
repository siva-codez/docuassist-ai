import { NextResponse } from "next/server";
import { requireAuthenticatedUser, UnauthorizedError } from "@/lib/utils/auth";
import { logger } from "@/lib/utils/logger";
import { apiRateLimiter } from "@/lib/utils/rate-limit";
import { DocumentService } from "@/services/document.service";
import type { DocumentRecord } from "@/types";

export async function GET(request: Request) {
  try {
    const user = requireAuthenticatedUser(request);
    const service = new DocumentService();
    const documents = await service.listDocuments(user.userId);

    const stats = {
      total: documents.length,
      indexed: documents.filter((d) => d.status === "indexed").length,
      pending: documents.filter(
        (d) => d.status === "pending" || d.status === "processing"
      ).length,
      unsupportedOcr: documents.filter((d) => d.status === "unsupported_ocr")
        .length,
      failed: documents.filter((d) => d.status === "failed").length,
    };

    return NextResponse.json({ documents, stats }, { status: 200 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    logger.error("Failed to list documents", { error });
    return NextResponse.json(
      { error: "Unable to list documents." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = requireAuthenticatedUser(request);
    const userId = user.userId;
    const rate = apiRateLimiter.check(`upload:${userId}`);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Rate limit exceeded. Please try again shortly." },
        { status: 429 }
      );
    }

    const formData = await request.formData();
    const rawFiles = [
      ...formData.getAll("files"),
      ...formData.getAll("file"),
    ].filter((item): item is File => item instanceof File);

    if (rawFiles.length === 0) {
      return NextResponse.json(
        { error: "No files provided. Attach one or more files under 'files'." },
        { status: 400 }
      );
    }

    const service = new DocumentService();
    const uploaded: DocumentRecord[] = [];
    const errors: Array<{ fileName: string; error: string }> = [];

    for (const file of rawFiles) {
      try {
        const arrayBuffer = await file.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        const record = await service.uploadAndProcessDocument({
          userId,
          fileName: file.name,
          mimeType: file.type,
          buffer,
        });
        uploaded.push(record);
      } catch (err) {
        errors.push({
          fileName: file.name,
          error: err instanceof Error ? err.message : "Upload failed",
        });
      }
    }

    const status = uploaded.length > 0 ? 201 : 400;
    return NextResponse.json({ documents: uploaded, errors }, { status });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    logger.error("Upload request failed", { error });
    return NextResponse.json(
      { error: "Document upload failed." },
      { status: 500 }
    );
  }
}
