import type { AiProviderType, ChatHistoryItem, Citation } from "@/types";

export interface AiQueryParams {
  userId: string;
  question: string;
  history?: ChatHistoryItem[];
  documentIds?: string[];
}

export interface AiAnswerResult {
  answer: string;
  citations: Citation[];
  provider: AiProviderType;
  grounded: boolean;
}

export interface AiProvider {
  readonly providerName: AiProviderType;
  generateAnswer(params: AiQueryParams): Promise<AiAnswerResult>;
}
