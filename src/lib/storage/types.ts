export interface StorageUploadParams {
  userId: string;
  documentId: string;
  fileName: string;
  body: Buffer;
  contentType: string;
}

export interface StorageObjectRef {
  userId: string;
  documentId: string;
  fileName: string;
}

export interface StorageProvider {
  readonly providerName: "local" | "s3";
  buildKey(userId: string, documentId: string, fileName: string): string;
  uploadObject(params: StorageUploadParams): Promise<{ storageKey: string }>;
  getObject(ref: StorageObjectRef): Promise<Buffer>;
  deleteDocumentObjects(params: { userId: string; documentId: string }): Promise<void>;
  listDocumentKeys(params: { userId: string }): Promise<string[]>;
  getStorageUri(storageKey: string): string;
}
