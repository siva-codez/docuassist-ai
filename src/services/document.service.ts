import crypto from "crypto";
import { getMaxUploadSizeBytes } from "@/lib/config/env";
import { getIngestionProvider, type IngestionProvider } from "@/lib/ingestion";
import { getStorageProvider, type StorageProvider } from "@/lib/storage";
import { LocalMetadataStore } from "@/lib/storage/metadata-store";
import { logger } from "@/lib/utils/logger";
import { validateUploadedFileMeta } from "@/lib/validation/schemas";
import type { DocumentRecord } from "@/types";

export class DocumentService {
  constructor(
    private readonly storage: StorageProvider = getStorageProvider(),
    private readonly ingestion: IngestionProvider = getIngestionProvider(),
    private readonly metadataStore: LocalMetadataStore = new LocalMetadataStore()
  ) {}

  async uploadAndProcessDocument(params: {
    userId: string;
    fileName: string;
    mimeType: string;
    buffer: Buffer;
  }): Promise<DocumentRecord> {
    const validation = validateUploadedFileMeta({
      fileName: params.fileName,
      mimeType: params.mimeType,
      sizeBytes: params.buffer.length,
      maxSizeBytes: getMaxUploadSizeBytes(),
    });

    if (!validation.valid) {
      throw new Error(validation.error);
    }

    const documentId = crypto.randomUUID();
    const now = new Date().toISOString();

    const { storageKey } = await this.storage.uploadObject({
      userId: params.userId,
      documentId,
      fileName: validation.sanitizedName,
      body: params.buffer,
      contentType: params.mimeType || "application/octet-stream",
    });

    const initialRecord: DocumentRecord = {
      id: documentId,
      userId: params.userId,
      fileName: validation.sanitizedName,
      originalName: params.fileName,
      mimeType: params.mimeType || "application/octet-stream",
      extension: validation.extension,
      sizeBytes: params.buffer.length,
      storageKey,
      storageProvider: this.storage.providerName,
      status: "pending",
      uploadedAt: now,
      updatedAt: now,
    };

    await this.metadataStore.saveDocument(initialRecord);

    logger.info("Document uploaded; starting ingestion", {
      userId: params.userId,
      documentId,
      extension: validation.extension,
      storageProvider: this.storage.providerName,
    });

    await this.ingestion.submitDocument({
      document: initialRecord,
      fileBuffer: params.buffer,
    });

    const updated = await this.metadataStore.getDocument(params.userId, documentId);
    return updated ?? initialRecord;
  }

  async listDocuments(userId: string): Promise<DocumentRecord[]> {
    return this.metadataStore.listDocuments(userId);
  }

  async getDocument(
    userId: string,
    documentId: string
  ): Promise<DocumentRecord | null> {
    return this.metadataStore.getDocument(userId, documentId);
  }

  async downloadDocument(
    userId: string,
    documentId: string
  ): Promise<{ record: DocumentRecord; buffer: Buffer } | null> {
    const record = await this.metadataStore.getDocument(userId, documentId);
    if (!record || record.userId !== userId) {
      return null;
    }

    const buffer = await this.storage.getObject({
      userId,
      documentId: record.id,
      fileName: record.fileName,
    });

    return { record, buffer };
  }

  async deleteDocument(userId: string, documentId: string): Promise<boolean> {
    const record = await this.metadataStore.getDocument(userId, documentId);
    if (!record || record.userId !== userId) {
      return false;
    }

    await this.storage.deleteDocumentObjects({ userId, documentId });
    await this.ingestion.deleteDocumentIndex(userId, documentId);
    const deleted = await this.metadataStore.deleteDocument(userId, documentId);

    logger.info("Document deleted", { userId, documentId, deleted });
    return deleted;
  }
}
