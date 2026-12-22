import { getConfig } from "@/lib/config/env";
import { BedrockIngestionProvider } from "./bedrock-ingestion.provider";
import { LocalIngestionProvider } from "./local-ingestion.provider";
import type { IngestionProvider } from "./types";

export type { IngestionProvider, IngestionSubmitParams } from "./types";
export { LocalIngestionProvider } from "./local-ingestion.provider";
export { BedrockIngestionProvider } from "./bedrock-ingestion.provider";

export function getIngestionProvider(): IngestionProvider {
  const cfg = getConfig();
  if (cfg.INGESTION_PROVIDER === "bedrock") {
    return new BedrockIngestionProvider();
  }
  return new LocalIngestionProvider();
}
