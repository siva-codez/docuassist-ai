import { describe, expect, it } from "vitest";
import {
  assertSafePathSegment,
  sanitizeFilename,
  validateUploadedFileMeta,
} from "@/lib/validation/schemas";

describe("File and path validation", () => {
  const maxBytes = 20 * 1024 * 1024;

  it("accepts supported document and image types", () => {
    const pdf = validateUploadedFileMeta({
      fileName: "architecture.pdf",
      mimeType: "application/pdf",
      sizeBytes: 1024,
      maxSizeBytes: maxBytes,
    });
    expect(pdf.valid).toBe(true);

    const md = validateUploadedFileMeta({
      fileName: "notes.md",
      mimeType: "text/markdown",
      sizeBytes: 512,
      maxSizeBytes: maxBytes,
    });
    expect(md.valid).toBe(true);

    const png = validateUploadedFileMeta({
      fileName: "diagram.png",
      mimeType: "image/png",
      sizeBytes: 2048,
      maxSizeBytes: maxBytes,
    });
    expect(png.valid).toBe(true);
  });

  it("rejects unsupported extensions and mismatched MIME types", () => {
    const exe = validateUploadedFileMeta({
      fileName: "malware.exe",
      mimeType: "application/octet-stream",
      sizeBytes: 100,
      maxSizeBytes: maxBytes,
    });
    expect(exe.valid).toBe(false);

    const spoofed = validateUploadedFileMeta({
      fileName: "fake.pdf",
      mimeType: "text/html",
      sizeBytes: 100,
      maxSizeBytes: maxBytes,
    });
    expect(spoofed.valid).toBe(false);
  });

  it("rejects empty files and oversized files", () => {
    const empty = validateUploadedFileMeta({
      fileName: "empty.txt",
      mimeType: "text/plain",
      sizeBytes: 0,
      maxSizeBytes: maxBytes,
    });
    expect(empty.valid).toBe(false);

    const huge = validateUploadedFileMeta({
      fileName: "huge.txt",
      mimeType: "text/plain",
      sizeBytes: maxBytes + 1,
      maxSizeBytes: maxBytes,
    });
    expect(huge.valid).toBe(false);
  });

  it("sanitizes filenames and blocks path traversal segments", () => {
    expect(sanitizeFilename("../../etc/passwd")).toBe("passwd");
    expect(sanitizeFilename("my report (v1).pdf")).toBe("my_report__v1_.pdf");
    expect(() => assertSafePathSegment("../secret")).toThrow();
    expect(() => assertSafePathSegment("user/other")).toThrow();
    expect(assertSafePathSegment("demo-user_1")).toBe("demo-user_1");
  });
});
