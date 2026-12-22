import type { DocumentChunk } from "@/types";

export interface ChunkingOptions {
  chunkSize?: number;
  overlap?: number;
}

export interface PageText {
  pageNumber?: number;
  text: string;
}

function normalizeWhitespace(text: string): string {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function chunkPages(params: {
  documentId: string;
  userId: string;
  documentName: string;
  pages: PageText[];
  options?: ChunkingOptions;
}): DocumentChunk[] {
  const chunkSize = params.options?.chunkSize ?? 900;
  const overlap = params.options?.overlap ?? 150;
  const chunks: DocumentChunk[] = [];
  let globalIndex = 0;

  for (const page of params.pages) {
    const cleaned = normalizeWhitespace(page.text);
    if (!cleaned) continue;

    let start = 0;
    while (start < cleaned.length) {
      let end = Math.min(start + chunkSize, cleaned.length);
      if (end < cleaned.length) {
        const lastBoundary = Math.max(
          cleaned.lastIndexOf("\n", end),
          cleaned.lastIndexOf(". ", end),
          cleaned.lastIndexOf(" ", end)
        );
        if (lastBoundary > start + Math.floor(chunkSize * 0.5)) {
          end = lastBoundary + 1;
        }
      }

      const slice = cleaned.slice(start, end).trim();
      if (slice.length > 0) {
        chunks.push({
          id: `${params.documentId}::chunk-${globalIndex}`,
          documentId: params.documentId,
          userId: params.userId,
          documentName: params.documentName,
          content: slice,
          chunkIndex: globalIndex,
          ...(page.pageNumber !== undefined ? { pageNumber: page.pageNumber } : {}),
        });
        globalIndex += 1;
      }

      if (end >= cleaned.length) break;
      start = Math.max(end - overlap, start + 1);
    }
  }

  return chunks;
}
