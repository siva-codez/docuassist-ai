import { z } from "zod";
import path from "path";
import type { SupportedExtension } from "@/types";

export const ALLOWED_EXTENSIONS: readonly SupportedExtension[] = [
  "pdf",
  "txt",
  "md",
  "png",
  "jpg",
  "jpeg",
  "webp",
];

export const TEXT_EXTRACTABLE_EXTENSIONS: readonly SupportedExtension[] = [
  "pdf",
  "txt",
  "md",
];

export const IMAGE_EXTENSIONS: readonly SupportedExtension[] = [
  "png",
  "jpg",
  "jpeg",
  "webp",
];

export const MIME_TYPE_MAP: Record<SupportedExtension, string[]> = {
  pdf: ["application/pdf"],
  txt: ["text/plain"],
  md: ["text/markdown", "text/plain", "text/x-markdown"],
  png: ["image/png"],
  jpg: ["image/jpeg"],
  jpeg: ["image/jpeg"],
  webp: ["image/webp"],
};

export function getExtensionFromFilename(filename: string): string {
  const ext = path.extname(filename).toLowerCase().replace(/^\./, "");
  return ext;
}

export function isSupportedExtension(ext: string): ext is SupportedExtension {
  return (ALLOWED_EXTENSIONS as readonly string[]).includes(ext);
}

export function isImageExtension(ext: SupportedExtension): boolean {
  return (IMAGE_EXTENSIONS as readonly string[]).includes(ext);
}

export function sanitizeFilename(filename: string): string {
  const base = path.basename(filename).trim();
  const cleaned = base
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/\.{2,}/g, ".")
    .replace(/^\.+/, "");
  return cleaned || "document";
}

export function assertSafePathSegment(segment: string, label = "identifier"): string {
  if (!segment || !/^[a-zA-Z0-9._-]+$/.test(segment) || segment.includes("..")) {
    throw new Error(`Invalid ${label}`);
  }
  return segment;
}

export function validateUploadedFileMeta(params: {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  maxSizeBytes: number;
}): { valid: true; extension: SupportedExtension; sanitizedName: string } | { valid: false; error: string } {
  const { fileName, mimeType, sizeBytes, maxSizeBytes } = params;

  if (!fileName || fileName.trim().length === 0) {
    return { valid: false, error: "File name is required." };
  }

  if (sizeBytes <= 0) {
    return { valid: false, error: "File cannot be empty." };
  }

  if (sizeBytes > maxSizeBytes) {
    const maxMb = Math.round(maxSizeBytes / (1024 * 1024));
    return {
      valid: false,
      error: `File exceeds maximum allowed size of ${maxMb} MB.`,
    };
  }

  const ext = getExtensionFromFilename(fileName);
  if (!isSupportedExtension(ext)) {
    return {
      valid: false,
      error: `Unsupported file extension ".${ext || "unknown"}". Allowed: ${ALLOWED_EXTENSIONS.join(", ")}.`,
    };
  }

  const normalizedMime = (mimeType || "").toLowerCase().split(";")[0].trim();
  const allowedMimes = MIME_TYPE_MAP[ext];
  // Allow empty/generic octet-stream only if browser didn't detect .md MIME type
  const mimeAllowed =
    allowedMimes.includes(normalizedMime) ||
    (ext === "md" && (normalizedMime === "" || normalizedMime === "application/octet-stream"));

  if (!mimeAllowed) {
    return {
      valid: false,
      error: `MIME type "${normalizedMime || "unknown"}" does not match extension ".${ext}".`,
    };
  }

  return {
    valid: true,
    extension: ext,
    sanitizedName: sanitizeFilename(fileName),
  };
}

export const chatRequestSchema = z.object({
  question: z
    .string()
    .trim()
    .min(1, "Question cannot be empty.")
    .max(4000, "Question cannot exceed 4000 characters."),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(8000),
      })
    )
    .max(20)
    .optional()
    .default([]),
  documentIds: z.array(z.string().min(1)).max(50).optional(),
});

export const ingestionTriggerSchema = z.object({
  documentId: z.string().min(1, "documentId is required"),
});

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(80, "Name cannot exceed 80 characters."),
  email: z.string().trim().email("Please enter a valid email address.").max(160),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password cannot exceed 128 characters."),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(1, "Password is required.").max(128),
});
