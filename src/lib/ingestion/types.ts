import type { DocumentRecord, IngestionJobResult } from "@/types";

export interface IngestionSubmitParams {
  document: DocumentRecord;
  fileBuffer: Buffer;
}

export interface IngestionProvider {
  readonly providerName: "local" | "bedrock";
  submitDocument(params: IngestionSubmitParams): Promise<IngestionJobResult>;
  getJobStatus(jobId: string, documentId: string): Promise<IngestionJobResult>;
  deleteDocumentIndex(userId: string, documentId: string): Promise<void>;
}
