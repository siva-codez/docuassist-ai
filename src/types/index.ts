export type SupportedExtension =
  | "pdf"
  | "txt"
  | "md"
  | "png"
  | "jpg"
  | "jpeg"
  | "webp";

export type ProcessingStatus =
  | "pending"
  | "processing"
  | "indexed"
  | "unsupported_ocr"
  | "failed";

export type StorageProviderType = "local" | "s3";
export type AiProviderType = "local" | "bedrock";
export type IngestionProviderType = "local" | "bedrock";

export interface DocumentRecord {
  id: string;
  userId: string;
  fileName: string;
  originalName: string;
  mimeType: string;
  extension: SupportedExtension;
  sizeBytes: number;
  storageKey: string;
  storageProvider: StorageProviderType;
  status: ProcessingStatus;
  uploadedAt: string;
  updatedAt: string;
  pageCount?: number;
  chunkCount?: number;
  extractedCharCount?: number;
  ingestionJobId?: string;
  errorMessage?: string;
  notes?: string;
}

export interface DocumentChunk {
  id: string;
  documentId: string;
  userId: string;
  documentName: string;
  content: string;
  chunkIndex: number;
  pageNumber?: number;
  sectionTitle?: string;
}

export interface Citation {
  documentId: string;
  documentName: string;
  excerpt: string;
  sourceLocation?: string;
  s3Uri?: string;
  pageNumber?: number;
  chunkIndex?: number;
  score?: number;
}

export interface ChatHistoryItem {
  role: "user" | "assistant";
  content: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
  createdAt: string;
  provider?: AiProviderType;
  grounded?: boolean;
}

export interface IngestionJobResult {
  jobId: string;
  documentId: string;
  provider: IngestionProviderType;
  status: ProcessingStatus;
  message?: string;
  updatedAt: string;
}

export interface HealthStatus {
  status: "ok" | "degraded";
  timestamp: string;
  appName: string;
  environment: string;
  providers: {
    storage: StorageProviderType;
    ai: AiProviderType;
    ingestion: IngestionProviderType;
  };
  awsConfigured: {
    region: boolean;
    documentsBucket: boolean;
    knowledgeBaseId: boolean;
    dataSourceId: boolean;
    bedrockModelArn: boolean;
  };
  limitations: {
    auth: string;
    imageOcr: string;
  };
}
