import crypto from "crypto";
import { getAiProvider, type AiProvider } from "@/lib/ai";
import { logger } from "@/lib/utils/logger";
import type { ChatHistoryItem, ChatMessage } from "@/types";

export class ChatService {
  constructor(private readonly aiProvider: AiProvider = getAiProvider()) {}

  async askQuestion(params: {
    userId: string;
    question: string;
    history?: ChatHistoryItem[];
    documentIds?: string[];
  }): Promise<ChatMessage> {
    logger.info("Processing chat query", {
      userId: params.userId,
      provider: this.aiProvider.providerName,
      questionLength: params.question.length,
    });

    const result = await this.aiProvider.generateAnswer({
      userId: params.userId,
      question: params.question,
      history: params.history,
      documentIds: params.documentIds,
    });

    return {
      id: crypto.randomUUID(),
      role: "assistant",
      content: result.answer,
      citations: result.citations,
      createdAt: new Date().toISOString(),
      provider: result.provider,
      grounded: result.grounded,
    };
  }
}
