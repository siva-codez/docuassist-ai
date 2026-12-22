import { getConfig } from "@/lib/config/env";
import { BedrockRagProvider } from "./bedrock-rag.provider";
import { LocalRagProvider } from "./local-rag.provider";
import type { AiProvider } from "./types";

export type { AiProvider, AiQueryParams, AiAnswerResult } from "./types";
export { LocalRagProvider } from "./local-rag.provider";
export { BedrockRagProvider } from "./bedrock-rag.provider";
export { retrieveRelevantChunks, tokenizeQuery } from "./local-retriever";

export function getAiProvider(): AiProvider {
  const cfg = getConfig();
  if (cfg.AI_PROVIDER === "bedrock") {
    return new BedrockRagProvider();
  }
  return new LocalRagProvider();
}
