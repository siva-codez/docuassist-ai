import fs from "fs/promises";
import path from "path";
import { getLocalStorageRoot } from "@/lib/config/env";
import { assertSafePathSegment, sanitizeFilename } from "@/lib/validation/schemas";
import type { StorageObjectRef, StorageProvider, StorageUploadParams } from "./types";

export class LocalStorageProvider implements StorageProvider {
  readonly providerName = "local" as const;

  constructor(private readonly rootDir: string = getLocalStorageRoot()) {}

  buildKey(userId: string, documentId: string, fileName: string): string {
    const safeUser = assertSafePathSegment(userId, "userId");
    const safeDoc = assertSafePathSegment(documentId, "documentId");
    const safeFile = sanitizeFilename(fileName);
    return `documents/users/${safeUser}/${safeDoc}/${safeFile}`;
  }

  private resolveSafePath(relativeKey: string): string {
    const resolvedRoot = path.resolve(this.rootDir);
    const resolvedTarget = path.resolve(resolvedRoot, relativeKey);
    if (
      resolvedTarget !== resolvedRoot &&
      !resolvedTarget.startsWith(resolvedRoot + path.sep)
    ) {
      throw new Error("Path traversal detected");
    }
    return resolvedTarget;
  }

  async uploadObject(params: StorageUploadParams): Promise<{ storageKey: string }> {
    const storageKey = this.buildKey(params.userId, params.documentId, params.fileName);
    const targetPath = this.resolveSafePath(storageKey);
    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, params.body);
    return { storageKey };
  }

  async getObject(ref: StorageObjectRef): Promise<Buffer> {
    const storageKey = this.buildKey(ref.userId, ref.documentId, ref.fileName);
    const targetPath = this.resolveSafePath(storageKey);
    return fs.readFile(targetPath);
  }

  async deleteDocumentObjects(params: {
    userId: string;
    documentId: string;
  }): Promise<void> {
    const safeUser = assertSafePathSegment(params.userId, "userId");
    const safeDoc = assertSafePathSegment(params.documentId, "documentId");
    const docDir = this.resolveSafePath(`documents/users/${safeUser}/${safeDoc}`);
    await fs.rm(docDir, { recursive: true, force: true });
  }

  async listDocumentKeys(params: { userId: string }): Promise<string[]> {
    const safeUser = assertSafePathSegment(params.userId, "userId");
    const userDir = this.resolveSafePath(`documents/users/${safeUser}`);
    try {
      const docDirs = await fs.readdir(userDir, { withFileTypes: true });
      const keys: string[] = [];
      for (const entry of docDirs) {
        if (!entry.isDirectory()) continue;
        const files = await fs.readdir(path.join(userDir, entry.name), {
          withFileTypes: true,
        });
        for (const file of files) {
          if (file.isFile()) {
            keys.push(`documents/users/${safeUser}/${entry.name}/${file.name}`);
          }
        }
      }
      return keys;
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") {
        return [];
      }
      throw err;
    }
  }

  getStorageUri(storageKey: string): string {
    return `local://${storageKey}`;
  }
}
