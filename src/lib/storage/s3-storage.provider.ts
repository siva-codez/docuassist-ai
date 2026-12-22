import {
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getConfig } from "@/lib/config/env";
import { assertSafePathSegment, sanitizeFilename } from "@/lib/validation/schemas";
import type { StorageObjectRef, StorageProvider, StorageUploadParams } from "./types";

export class S3StorageProvider implements StorageProvider {
  readonly providerName = "s3" as const;
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor(options?: { region?: string; bucket?: string; client?: S3Client }) {
    const cfg = getConfig();
    const region = options?.region ?? cfg.AWS_REGION;
    this.bucket = options?.bucket ?? cfg.DOCUMENTS_BUCKET;
    if (!this.bucket) {
      throw new Error("DOCUMENTS_BUCKET is required for S3StorageProvider");
    }
    this.client = options?.client ?? new S3Client({ region });
  }

  buildKey(userId: string, documentId: string, fileName: string): string {
    const safeUser = assertSafePathSegment(userId, "userId");
    const safeDoc = assertSafePathSegment(documentId, "documentId");
    const safeFile = sanitizeFilename(fileName);
    return `documents/users/${safeUser}/${safeDoc}/${safeFile}`;
  }

  async uploadObject(params: StorageUploadParams): Promise<{ storageKey: string }> {
    const storageKey = this.buildKey(params.userId, params.documentId, params.fileName);
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: storageKey,
        Body: params.body,
        ContentType: params.contentType,
        ServerSideEncryption: "AES256",
        Metadata: {
          userid: params.userId,
          documentid: params.documentId,
        },
      })
    );
    return { storageKey };
  }

  async getObject(ref: StorageObjectRef): Promise<Buffer> {
    const storageKey = this.buildKey(ref.userId, ref.documentId, ref.fileName);
    const response = await this.client.send(
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: storageKey,
      })
    );
    if (!response.Body) {
      throw new Error("Empty S3 object body");
    }
    const bytes = await response.Body.transformToByteArray();
    return Buffer.from(bytes);
  }

  async deleteDocumentObjects(params: {
    userId: string;
    documentId: string;
  }): Promise<void> {
    const safeUser = assertSafePathSegment(params.userId, "userId");
    const safeDoc = assertSafePathSegment(params.documentId, "documentId");
    const prefix = `documents/users/${safeUser}/${safeDoc}/`;

    const listed = await this.client.send(
      new ListObjectsV2Command({
        Bucket: this.bucket,
        Prefix: prefix,
      })
    );

    const objects = (listed.Contents ?? [])
      .map((obj) => obj.Key)
      .filter((key): key is string => Boolean(key))
      .map((Key) => ({ Key }));

    if (objects.length === 0) return;

    await this.client.send(
      new DeleteObjectsCommand({
        Bucket: this.bucket,
        Delete: { Objects: objects, Quiet: true },
      })
    );
  }

  async listDocumentKeys(params: { userId: string }): Promise<string[]> {
    const safeUser = assertSafePathSegment(params.userId, "userId");
    const prefix = `documents/users/${safeUser}/`;
    const listed = await this.client.send(
      new ListObjectsV2Command({
        Bucket: this.bucket,
        Prefix: prefix,
      })
    );
    return (listed.Contents ?? [])
      .map((obj) => obj.Key)
      .filter((key): key is string => Boolean(key));
  }

  getStorageUri(storageKey: string): string {
    return `s3://${this.bucket}/${storageKey}`;
  }
}
