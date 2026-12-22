import crypto from "crypto";
import { chunkPages } from "@/lib/document-processing/chunker";
import { extractDocumentText } from "@/lib/document-processing/extractor";
import { LocalMetadataStore } from "@/lib/storage/metadata-store";
import type { IngestionJobResult, ProcessingStatus } from "@/types";
import type { IngestionProvider, IngestionSubmitParams } from "./types";

export class LocalIngestionProvider implements IngestionProvider {
  readonly providerName = "local" as const;

  constructor(
    private readonly metadataStore: LocalMetadataStore = new LocalMetadataStore()
  ) {}

  async submitDocument(params: IngestionSubmitParams): Promise<IngestionJobResult> {
    const { document, fileBuffer } = params;
    const jobId = `local-job-${crypto.randomUUID()}`;
    const now = new Date().toISOString();

    try {
      const processingDoc = {
        ...document,
        status: "processing" as ProcessingStatus,
        ingestionJobId: jobId,
        updatedAt: now,
      };
      await this.metadataStore.saveDocument(processingDoc);

      const extracted = await extractDocumentText({
        buffer: fileBuffer,
        extension: document.extension,
      });

      if (!extracted.extractable) {
        const updated = {
          ...processingDoc,
          status: "unsupported_ocr" as ProcessingStatus,
          pageCount: extracted.pageCount,
          chunkCount: 0,
          extractedCharCount: 0,
          notes: extracted.note,
          updatedAt: new Date().toISOString(),
        };
        await this.metadataStore.saveDocument(updated);

        return {
          jobId,
          documentId: document.id,
          provider: "local",
          status: "unsupported_ocr",
          message: extracted.note,
          updatedAt: updated.updatedAt,
        };
      }

      const chunks = chunkPages({
        documentId: document.id,
        userId: document.userId,
        documentName: document.originalName,
        pages: extracted.pages,
      });

      await this.metadataStore.saveDocumentChunks(
        document.userId,
        document.id,
        chunks
      );

      const finalStatus: ProcessingStatus =
        chunks.length > 0 ? "indexed" : "failed";

      const updated = {
        ...processingDoc,
        status: finalStatus,
        pageCount: extracted.pageCount,
        chunkCount: chunks.length,
        extractedCharCount: extracted.charCount,
        notes: extracted.note,
        ...(chunks.length === 0
          ? { errorMessage: extracted.note ?? "No extractable text content found." }
          : {}),
        updatedAt: new Date().toISOString(),
      };
      await this.metadataStore.saveDocument(updated);

      return {
        jobId,
        documentId: document.id,
        provider: "local",
        status: finalStatus,
        message:
          finalStatus === "indexed"
            ? `Locally indexed ${chunks.length} chunk(s).`
            : updated.errorMessage,
        updatedAt: updated.updatedAt,
      };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Local ingestion failed";
      const failedDoc = {
        ...document,
        status: "failed" as ProcessingStatus,
        ingestionJobId: jobId,
        errorMessage: message,
        updatedAt: new Date().toISOString(),
      };
      await this.metadataStore.saveDocument(failedDoc);

      return {
        jobId,
        documentId: document.id,
        provider: "local",
        status: "failed",
        message,
        updatedAt: failedDoc.updatedAt,
      };
    }
  }

  async getJobStatus(
    jobId: string,
    documentId: string
  ): Promise<IngestionJobResult> {
    return {
      jobId,
      documentId,
      provider: "local",
      status: "indexed",
      message: "Local ingestion executes synchronously on upload/re-index.",
      updatedAt: new Date().toISOString(),
    };
  }

  async deleteDocumentIndex(userId: string, documentId: string): Promise<void> {
    await this.metadataStore.deleteDocumentChunks(userId, documentId);
  }
}
