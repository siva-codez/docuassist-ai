import type { DocumentChunk } from "@/types";

const STOP_WORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "by", "for", "from", "has", "he",
  "in", "is", "it", "its", "of", "on", "or", "that", "the", "to", "was", "were",
  "will", "with", "what", "when", "where", "which", "who", "why", "how", "can",
  "could", "should", "would", "do", "does", "did", "about", "this", "these",
  "those", "there", "their", "them", "they", "you", "your", "me", "my", "we",
]);

export interface ScoredChunk {
  chunk: DocumentChunk;
  score: number;
  matchedTerms: string[];
}

export function tokenizeQuery(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token));
}

export function retrieveRelevantChunks(
  query: string,
  chunks: DocumentChunk[],
  topK = 4
): ScoredChunk[] {
  if (chunks.length === 0) return [];

  const terms = Array.from(new Set(tokenizeQuery(query)));
  if (terms.length === 0) return [];

  const normalizedQuery = query.toLowerCase().trim();

  // Compute document frequency for IDF weighting
  const df = new Map<string, number>();
  for (const term of terms) {
    let count = 0;
    for (const chunk of chunks) {
      if (chunk.content.toLowerCase().includes(term)) {
        count += 1;
      }
    }
    df.set(term, count);
  }

  const scored: ScoredChunk[] = [];
  const totalDocs = chunks.length;

  for (const chunk of chunks) {
    const lower = chunk.content.toLowerCase();
    let score = 0;
    const matchedTerms: string[] = [];

    for (const term of terms) {
      const occurrences = lower.split(term).length - 1;
      if (occurrences > 0) {
        matchedTerms.push(term);
        const termDf = df.get(term) ?? 1;
        const idf = Math.log(1 + totalDocs / termDf);
        const tf = Math.min(occurrences, 5);
        score += tf * idf;
      }
    }

    // Bonus for exact multi-word phrase match
    if (normalizedQuery.length >= 6 && lower.includes(normalizedQuery)) {
      score += 4;
    }

    // Slight boost for covering a higher fraction of query terms
    if (matchedTerms.length > 0) {
      score *= 0.6 + 0.4 * (matchedTerms.length / terms.length);
      scored.push({ chunk, score, matchedTerms });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}
