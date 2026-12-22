import { NextResponse } from "next/server";
import { getConfig } from "@/lib/config/env";
import type { HealthStatus } from "@/types";

export async function GET() {
  try {
    const cfg = getConfig();

    const payload: HealthStatus = {
      status: "ok",
      timestamp: new Date().toISOString(),
      appName: cfg.NEXT_PUBLIC_APP_NAME,
      environment: cfg.APP_ENV,
      providers: {
        storage: cfg.STORAGE_PROVIDER,
        ai: cfg.AI_PROVIDER,
        ingestion: cfg.INGESTION_PROVIDER,
      },
      awsConfigured: {
        region: Boolean(cfg.AWS_REGION),
        documentsBucket: Boolean(cfg.DOCUMENTS_BUCKET),
        knowledgeBaseId: Boolean(cfg.KNOWLEDGE_BASE_ID),
        dataSourceId: Boolean(cfg.DATA_SOURCE_ID),
        bedrockModelArn: Boolean(cfg.BEDROCK_MODEL_ARN),
      },
      limitations: {
        auth: "Server-side signed HttpOnly session auth isolates users; integrate Cognito/OIDC and persistent DB/S3 for multi-instance scale.",
        imageOcr:
          "Images (.png, .jpg, .jpeg, .webp) are stored with an OCR extension point; visual Q&A and OCR are not enabled in local mode.",
      },
    };

    return NextResponse.json(payload, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      {
        status: "degraded",
        timestamp: new Date().toISOString(),
        error:
          error instanceof Error
            ? error.message
            : "Configuration validation failed",
      },
      { status: 500 }
    );
  }
}
