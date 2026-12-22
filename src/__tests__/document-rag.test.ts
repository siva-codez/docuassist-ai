import fs from "fs/promises";
import os from "os";
import path from "path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { LocalRagProvider } from "@/lib/ai/local-rag.provider";
import { chunkPages } from "@/lib/document-processing/chunker";
import { extractDocumentText } from "@/lib/document-processing/extractor";
import { LocalIngestionProvider } from "@/lib/ingestion/local-ingestion.provider";
import { LocalStorageProvider } from "@/lib/storage/local-storage.provider";
import { LocalMetadataStore } from "@/lib/storage/metadata-store";
import { DocumentService } from "@/services/document.service";

describe("Document lifecycle, processing, retrieval, and citations", () => {
  let tempDir: string;
  let storage: LocalStorageProvider;
  let metadataStore: LocalMetadataStore;
  let ingestion: LocalIngestionProvider;
  let docService: DocumentService;
  let ragProvider: LocalRagProvider;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "documind-test-"));
    storage = new LocalStorageProvider(tempDir);
    metadataStore = new LocalMetadataStore(tempDir);
    ingestion = new LocalIngestionProvider(metadataStore);
    docService = new DocumentService(storage, ingestion, metadataStore);
    ragProvider = new LocalRagProvider(metadataStore);
  });

  afterEach(async () => {
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it("extracts text from markdown and txt and chunks content", async () => {
    const content = "# Architecture\n\nAmazon Bedrock provides RetrieveAndGenerate for RAG.";
    const extracted = await extractDocumentText({
      buffer: Buffer.from(content, "utf-8"),
      extension: "md",
    });

    expect(extracted.extractable).toBe(true);
    expect(extracted.pages.length).toBe(1);

    const chunks = chunkPages({
      documentId: "doc-1",
      userId: "user-1",
      documentName: "arch.md",
      pages: extracted.pages,
    });
    expect(chunks.length).toBe(1);
    expect(chunks[0]?.content).toContain("RetrieveAndGenerate");
  });

  it("stores images with explicit OCR limitation status", async () => {
    const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const record = await docService.uploadAndProcessDocument({
      userId: "user-a",
      fileName: "diagram.png",
      mimeType: "image/png",
      buffer: pngHeader,
    });

    expect(record.status).toBe("unsupported_ocr");
    expect(record.notes).toContain("OCR");
  });

  it("uploads, lists, scopes by user, retrieves citations, and deletes documents", async () => {
    const uploaded = await docService.uploadAndProcessDocument({
      userId: "user-a",
      fileName: "bedrock-guide.txt",
      mimeType: "text/plain",
      buffer: Buffer.from(
        "Amazon S3 stores private user documents under documents/users/{userId}/{documentId}/. Bedrock Knowledge Bases index those documents for grounded answers.",
        "utf-8"
      ),
    });

    expect(uploaded.status).toBe("indexed");
    expect(uploaded.chunkCount).toBeGreaterThan(0);
    expect(uploaded.storageKey).toBe(
      `documents/users/user-a/${uploaded.id}/bedrock-guide.txt`
    );

    // User A sees the document; User B does not
    const userADocs = await docService.listDocuments("user-a");
    const userBDocs = await docService.listDocuments("user-b");
    expect(userADocs).toHaveLength(1);
    expect(userBDocs).toHaveLength(0);

    // Grounded RAG answer with citations
    const answer = await ragProvider.generateAnswer({
      userId: "user-a",
      question: "Where does Amazon S3 store user documents?",
    });
    expect(answer.grounded).toBe(true);
    expect(answer.citations.length).toBeGreaterThan(0);
    expect(answer.citations[0]?.documentName).toBe("bedrock-guide.txt");
    expect(answer.citations[0]?.excerpt).toContain("Amazon S3");

    // Insufficient evidence fallback
    const ungrounded = await ragProvider.generateAnswer({
      userId: "user-a",
      question: "What is the quarterly revenue of Mars Corp in 2099?",
    });
    expect(ungrounded.grounded).toBe(false);
    expect(ungrounded.citations).toHaveLength(0);

    // Delete removes metadata, file, and chunks
    const deleted = await docService.deleteDocument("user-a", uploaded.id);
    expect(deleted).toBe(true);
    expect(await docService.listDocuments("user-a")).toHaveLength(0);
  });
});
