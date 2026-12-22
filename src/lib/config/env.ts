import { z } from "zod";
import path from "path";

const envSchema = z.object({
  APP_ENV: z
    .enum(["development", "test", "staging", "production"])
    .default("development"),
  NEXT_PUBLIC_APP_NAME: z.string().min(1).default("DocuMind AI"),
  STORAGE_PROVIDER: z.enum(["local", "s3"]).default("local"),
  AI_PROVIDER: z.enum(["local", "bedrock"]).default("local"),
  INGESTION_PROVIDER: z.enum(["local", "bedrock"]).default("local"),
  LOCAL_STORAGE_DIR: z.string().min(1).default(".local-data"),
  DEMO_USER_ID: z
    .string()
    .regex(/^[a-zA-Z0-9_-]+$/)
    .default("demo-user"),
  MAX_UPLOAD_SIZE_MB: z.coerce.number().min(1).max(100).default(20),
  AWS_REGION: z.string().default("us-east-1"),
  DOCUMENTS_BUCKET: z.string().optional().default(""),
  KNOWLEDGE_BASE_ID: z.string().optional().default(""),
  DATA_SOURCE_ID: z.string().optional().default(""),
  BEDROCK_MODEL_ARN: z.string().optional().default(""),
});

export type AppConfig = z.infer<typeof envSchema>;

let cachedConfig: AppConfig | null = null;

export function getConfig(forceReload = false): AppConfig {
  if (cachedConfig && !forceReload) {
    return cachedConfig;
  }

  const parsed = envSchema.safeParse({
    APP_ENV: process.env.APP_ENV || undefined,
    NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME || undefined,
    STORAGE_PROVIDER: process.env.STORAGE_PROVIDER || undefined,
    AI_PROVIDER: process.env.AI_PROVIDER || undefined,
    INGESTION_PROVIDER: process.env.INGESTION_PROVIDER || undefined,
    LOCAL_STORAGE_DIR: process.env.LOCAL_STORAGE_DIR || undefined,
    DEMO_USER_ID: process.env.DEMO_USER_ID || undefined,
    MAX_UPLOAD_SIZE_MB: process.env.MAX_UPLOAD_SIZE_MB || undefined,
    AWS_REGION: process.env.AWS_REGION || undefined,
    DOCUMENTS_BUCKET: process.env.DOCUMENTS_BUCKET || undefined,
    KNOWLEDGE_BASE_ID: process.env.KNOWLEDGE_BASE_ID || undefined,
    DATA_SOURCE_ID: process.env.DATA_SOURCE_ID || undefined,
    BEDROCK_MODEL_ARN: process.env.BEDROCK_MODEL_ARN || undefined,
  });

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${issues}`);
  }

  const cfg = parsed.data;

  if (cfg.STORAGE_PROVIDER === "s3" && !cfg.DOCUMENTS_BUCKET) {
    throw new Error(
      "DOCUMENTS_BUCKET is required when STORAGE_PROVIDER=s3"
    );
  }
  if (
    cfg.AI_PROVIDER === "bedrock" &&
    (!cfg.KNOWLEDGE_BASE_ID || !cfg.BEDROCK_MODEL_ARN)
  ) {
    throw new Error(
      "KNOWLEDGE_BASE_ID and BEDROCK_MODEL_ARN are required when AI_PROVIDER=bedrock"
    );
  }
  if (
    cfg.INGESTION_PROVIDER === "bedrock" &&
    (!cfg.KNOWLEDGE_BASE_ID || !cfg.DATA_SOURCE_ID)
  ) {
    throw new Error(
      "KNOWLEDGE_BASE_ID and DATA_SOURCE_ID are required when INGESTION_PROVIDER=bedrock"
    );
  }

  cachedConfig = cfg;
  return cfg;
}

export function getLocalStorageRoot(): string {
  const cfg = getConfig();
  return path.resolve(process.cwd(), cfg.LOCAL_STORAGE_DIR);
}

export function getMaxUploadSizeBytes(): number {
  return getConfig().MAX_UPLOAD_SIZE_MB * 1024 * 1024;
}
