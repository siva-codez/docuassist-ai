import { LocalMetadataStore } from "@/lib/storage/metadata-store";
import type { Citation } from "@/types";
import { retrieveRelevantChunks } from "./local-retriever";
import type { AiAnswerResult, AiProvider, AiQueryParams } from "./types";

function extractRelevantExcerpt(content: string, matchedTerms: string[]): string {
  const sentences = content
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (sentences.length === 0) {
    return content.slice(0, 320);
  }

  const matchingSentences = sentences.filter((s) => {
    const lower = s.toLowerCase();
    return matchedTerms.some((term) => lower.includes(term));
  });

  const selected =
    matchingSentences.length > 0
      ? matchingSentences.slice(0, 3).join(" ")
      : sentences.slice(0, 2).join(" ");

  return selected.length > 400 ? `${selected.slice(0, 397)}...` : selected;
}

export class LocalRagProvider implements AiProvider {
  readonly providerName = "local" as const;

  constructor(
    private readonly metadataStore: LocalMetadataStore = new LocalMetadataStore()
  ) {}

  async generateAnswer(params: AiQueryParams): Promise<AiAnswerResult> {
    const docs = await this.metadataStore.listDocuments(params.userId);
    const indexedDocs = docs.filter((d) => d.status === "indexed");

    if (indexedDocs.length === 0) {
      return {
        answer:
          "You don't have any processed text documents yet. Upload a PDF, TXT, or Markdown file on the Documents page, and I'll be ready to answer questions about it.",
        citations: [],
        provider: "local",
        grounded: false,
      };
    }

    const chunks = await this.metadataStore.getAllUserChunks(
      params.userId,
      params.documentIds
    );

    const effectiveQuery =
      params.history && params.history.length > 0 && params.question.split(/\s+/).length <= 4
        ? `${params.history[params.history.length - 1]?.content ?? ""} ${params.question}`
        : params.question;

    const topMatches = retrieveRelevantChunks(effectiveQuery, chunks, 4);

    if (topMatches.length === 0) {
      return {
        answer:
          "I couldn't find relevant information in your selected documents to answer that question. Try rephrasing your question or selecting another document.",
        citations: [],
        provider: "local",
        grounded: false,
      };
    }

    const docMap = new Map(indexedDocs.map((d) => [d.id, d]));

    const citations: Citation[] = topMatches.map(({ chunk, score, matchedTerms }) => {
      const doc = docMap.get(chunk.documentId);
      const excerpt = extractRelevantExcerpt(chunk.content, matchedTerms);
      return {
        documentId: chunk.documentId,
        documentName: chunk.documentName,
        excerpt,
        sourceLocation: doc ? `local://${doc.storageKey}` : undefined,
        pageNumber: chunk.pageNumber,
        chunkIndex: chunk.chunkIndex,
        score: Number(score.toFixed(3)),
      };
    });

    const uniqueDocCount = new Set(citations.map((c) => c.documentId)).size;
    const intro =
      uniqueDocCount === 1
        ? "Here is what I found in your document:"
        : "Here is what I found across your documents:";

    const bodyLines =
      citations.length === 1
        ? [citations[0]!.excerpt]
        : citations.map((c) => `- ${c.excerpt}`);

    const answer = [intro, "", ...bodyLines].join("\n");

    return {
      answer,
      citations,
      provider: "local",
      grounded: true,
    };
  }
}
