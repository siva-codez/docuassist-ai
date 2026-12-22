import type { SupportedExtension } from "@/types";
import { isImageExtension } from "@/lib/validation/schemas";
import { NoopImageOcrProcessor, type ImageOcrProcessor } from "./ocr";
import type { PageText } from "./chunker";

export interface ExtractedDocumentContent {
  extractable: boolean;
  pages: PageText[];
  pageCount?: number;
  charCount: number;
  note?: string;
}

interface PdfParseResult {
  text: string;
  numpages: number;
}

async function parsePdfBuffer(buffer: Buffer): Promise<PdfParseResult> {
  // Import internal implementation directly to avoid pdf-parse's index.js debug self-test
  const mod = await import("pdf-parse/lib/pdf-parse.js");
  const pdfParse = (mod.default ?? mod) as (buf: Buffer) => Promise<PdfParseResult>;
  return pdfParse(buffer);
}

export async function extractDocumentText(params: {
  buffer: Buffer;
  extension: SupportedExtension;
  ocrProcessor?: ImageOcrProcessor;
}): Promise<ExtractedDocumentContent> {
  const { buffer, extension } = params;

  if (isImageExtension(extension)) {
    const ocr = params.ocrProcessor ?? new NoopImageOcrProcessor();
    const result = await ocr.extractTextFromImage(buffer, extension);
    if (!result.supported || !result.text.trim()) {
      return {
        extractable: false,
        pages: [],
        charCount: 0,
        note: result.note,
      };
    }
    return {
      extractable: true,
      pages: [{ text: result.text }],
      charCount: result.text.length,
    };
  }

  if (extension === "txt" || extension === "md") {
    const text = buffer.toString("utf-8").trim();
    return {
      extractable: true,
      pages: text ? [{ text }] : [],
      pageCount: 1,
      charCount: text.length,
    };
  }

  if (extension === "pdf") {
    const parsed = await parsePdfBuffer(buffer);
    const rawText = (parsed.text ?? "").trim();
    // Split on form feed if present to preserve page boundaries when available
    const rawPages = rawText.includes("\f")
      ? rawText.split("\f")
      : [rawText];

    const pages: PageText[] = rawPages
      .map((pageText, idx) => ({
        pageNumber: rawPages.length > 1 ? idx + 1 : undefined,
        text: pageText.trim(),
      }))
      .filter((p) => p.text.length > 0);

    return {
      extractable: true,
      pages,
      pageCount: parsed.numpages || pages.length || 1,
      charCount: rawText.length,
      ...(rawText.length === 0
        ? {
            note: "No selectable text found in PDF (it may be a scanned/image-only PDF without OCR).",
          }
        : {}),
    };
  }

  return {
    extractable: false,
    pages: [],
    charCount: 0,
    note: `Unsupported extension for text extraction: .${extension}`,
  };
}
