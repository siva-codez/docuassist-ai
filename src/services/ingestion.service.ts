import { getIngestionProvider, type IngestionProvider } from "@/lib/ingestion";
import { getStorageProvider, type StorageProvider } from "@/lib/storage";
import { LocalMetadataStore } from "@/lib/storage/metadata-store";
import type { IngestionJobResult } from "@/types";

export class IngestionService {
  constructor(
    private readonly storage: StorageProvider = getStorageProvider(),
    private readonly ingestion: IngestionProvider = getIngestionProvider(),
    private readonly metadataStore: LocalMetadataStore = new LocalMetadataStore()
  ) {}

  async reindexDocument(
    userId: string,
    documentId: string
  ): Promise<IngestionJobResult | null> {
    const record = await this.metadataStore.getDocument(userId, documentId);
    if (!record || record.userId !== userId) {
      return null;
    }

    const fileBuffer = await this.storage.getObject({
      userId,
      documentId: record.id,
      fileName: record.fileName,
    });

    return this.ingestion.submitDocument({
      document: record,
      fileBuffer,
    });
  }

  async getJobStatus(
    userId: string,
    jobId: string,
    documentId: string
  ): Promise<IngestionJobResult | null> {
    const record = await this.metadataStore.getDocument(userId, documentId);
    if (!record || record.userId !== userId) {
      return null;
    }
    return this.ingestion.getJobStatus(jobId, documentId);
  }
}
