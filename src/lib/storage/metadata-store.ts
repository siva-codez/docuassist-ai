import fs from "fs/promises";
import path from "path";
import { getLocalStorageRoot } from "@/lib/config/env";
import { assertSafePathSegment } from "@/lib/validation/schemas";
import type { DocumentChunk, DocumentRecord } from "@/types";

export class LocalMetadataStore {
  constructor(private readonly rootDir: string = getLocalStorageRoot()) {}

  private resolveSafe(relativePath: string): string {
    const root = path.resolve(this.rootDir);
    const target = path.resolve(root, relativePath);
    if (target !== root && !target.startsWith(root + path.sep)) {
      throw new Error("Path traversal detected");
    }
    return target;
  }

  private getUserMetadataFile(userId: string): string {
    const safeUser = assertSafePathSegment(userId, "userId");
    return this.resolveSafe(`metadata/users/${safeUser}.json`);
  }

  private getDocumentIndexFile(userId: string, documentId: string): string {
    const safeUser = assertSafePathSegment(userId, "userId");
    const safeDoc = assertSafePathSegment(documentId, "documentId");
    return this.resolveSafe(`index/users/${safeUser}/${safeDoc}.json`);
  }

  async listDocuments(userId: string): Promise<DocumentRecord[]> {
    const file = this.getUserMetadataFile(userId);
    try {
      const raw = await fs.readFile(file, "utf-8");
      const parsed = JSON.parse(raw) as DocumentRecord[];
      return parsed.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") {
        return [];
      }
      throw err;
    }
  }

  async getDocument(
    userId: string,
    documentId: string
  ): Promise<DocumentRecord | null> {
    const docs = await this.listDocuments(userId);
    return docs.find((d) => d.id === documentId) ?? null;
  }

  async saveDocument(record: DocumentRecord): Promise<void> {
    const file = this.getUserMetadataFile(record.userId);
    await fs.mkdir(path.dirname(file), { recursive: true });
    const docs = await this.listDocuments(record.userId);
    const idx = docs.findIndex((d) => d.id === record.id);
    if (idx >= 0) {
      docs[idx] = record;
    } else {
      docs.push(record);
    }
    await fs.writeFile(file, JSON.stringify(docs, null, 2), "utf-8");
  }

  async deleteDocument(userId: string, documentId: string): Promise<boolean> {
    const file = this.getUserMetadataFile(userId);
    const docs = await this.listDocuments(userId);
    const filtered = docs.filter((d) => d.id !== documentId);
    if (filtered.length === docs.length) {
      return false;
    }
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, JSON.stringify(filtered, null, 2), "utf-8");
    await this.deleteDocumentChunks(userId, documentId);
    return true;
  }

  async saveDocumentChunks(
    userId: string,
    documentId: string,
    chunks: DocumentChunk[]
  ): Promise<void> {
    const file = this.getDocumentIndexFile(userId, documentId);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, JSON.stringify(chunks, null, 2), "utf-8");
  }

  async getDocumentChunks(
    userId: string,
    documentId: string
  ): Promise<DocumentChunk[]> {
    const file = this.getDocumentIndexFile(userId, documentId);
    try {
      const raw = await fs.readFile(file, "utf-8");
      return JSON.parse(raw) as DocumentChunk[];
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") {
        return [];
      }
      throw err;
    }
  }

  async getAllUserChunks(
    userId: string,
    documentIds?: string[]
  ): Promise<DocumentChunk[]> {
    const docs = await this.listDocuments(userId);
    const targetDocs = docs.filter(
      (d) =>
        d.status === "indexed" &&
        (!documentIds || documentIds.length === 0 || documentIds.includes(d.id))
    );
    const all: DocumentChunk[] = [];
    for (const doc of targetDocs) {
      const chunks = await this.getDocumentChunks(userId, doc.id);
      all.push(...chunks);
    }
    return all;
  }

  async deleteDocumentChunks(userId: string, documentId: string): Promise<void> {
    const file = this.getDocumentIndexFile(userId, documentId);
    await fs.rm(file, { force: true });
  }
}
