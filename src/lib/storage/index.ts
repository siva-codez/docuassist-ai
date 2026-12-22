import { getConfig } from "@/lib/config/env";
import { LocalStorageProvider } from "./local-storage.provider";
import { S3StorageProvider } from "./s3-storage.provider";
import type { StorageProvider } from "./types";

export type { StorageProvider, StorageUploadParams, StorageObjectRef } from "./types";
export { LocalStorageProvider } from "./local-storage.provider";
export { S3StorageProvider } from "./s3-storage.provider";

export function getStorageProvider(): StorageProvider {
  const cfg = getConfig();
  if (cfg.STORAGE_PROVIDER === "s3") {
    return new S3StorageProvider();
  }
  return new LocalStorageProvider();
}
