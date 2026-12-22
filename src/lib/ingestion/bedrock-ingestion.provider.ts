import {
  BedrockAgentClient,
  GetIngestionJobCommand,
  StartIngestionJobCommand,
  type IngestionJobStatus,
} from "@aws-sdk/client-bedrock-agent";
import { getConfig } from "@/lib/config/env";
import type { IngestionJobResult, ProcessingStatus } from "@/types";
import type { IngestionProvider, IngestionSubmitParams } from "./types";

function mapBedrockJobStatus(status?: IngestionJobStatus): ProcessingStatus {
  switch (status) {
    case "COMPLETE":
      return "indexed";
    case "FAILED":
    case "STOPPED":
      return "failed";
    case "IN_PROGRESS":
    case "STARTING":
    default:
      return "processing";
  }
}

export class BedrockIngestionProvider implements IngestionProvider {
  readonly providerName = "bedrock" as const;
  private readonly client: BedrockAgentClient;
  private readonly knowledgeBaseId: string;
  private readonly dataSourceId: string;

  constructor(options?: {
    region?: string;
    knowledgeBaseId?: string;
    dataSourceId?: string;
    client?: BedrockAgentClient;
  }) {
    const cfg = getConfig();
    this.knowledgeBaseId = options?.knowledgeBaseId ?? cfg.KNOWLEDGE_BASE_ID;
    this.dataSourceId = options?.dataSourceId ?? cfg.DATA_SOURCE_ID;
    if (!this.knowledgeBaseId || !this.dataSourceId) {
      throw new Error(
        "KNOWLEDGE_BASE_ID and DATA_SOURCE_ID are required for BedrockIngestionProvider"
      );
    }
    this.client =
      options?.client ??
      new BedrockAgentClient({
        region: options?.region ?? cfg.AWS_REGION,
        maxAttempts: 3,
      });
  }

  async submitDocument(params: IngestionSubmitParams): Promise<IngestionJobResult> {
    const response = await this.client.send(
      new StartIngestionJobCommand({
        knowledgeBaseId: this.knowledgeBaseId,
        dataSourceId: this.dataSourceId,
        description: `Sync document ${params.document.id} (${params.document.originalName})`,
      })
    );

    const job = response.ingestionJob;
    return {
      jobId: job?.ingestionJobId ?? "unknown",
      documentId: params.document.id,
      provider: "bedrock",
      status: mapBedrockJobStatus(job?.status),
      message: "Bedrock Knowledge Base ingestion job started.",
      updatedAt: (job?.updatedAt ?? new Date()).toISOString(),
    };
  }

  async getJobStatus(
    jobId: string,
    documentId: string
  ): Promise<IngestionJobResult> {
    const response = await this.client.send(
      new GetIngestionJobCommand({
        knowledgeBaseId: this.knowledgeBaseId,
        dataSourceId: this.dataSourceId,
        ingestionJobId: jobId,
      })
    );

    const job = response.ingestionJob;
    return {
      jobId: job?.ingestionJobId ?? jobId,
      documentId,
      provider: "bedrock",
      status: mapBedrockJobStatus(job?.status),
      message: job?.failureReasons?.join("; "),
      updatedAt: (job?.updatedAt ?? new Date()).toISOString(),
    };
  }

  async deleteDocumentIndex(
    userId: string,
    documentId: string
  ): Promise<void> {
    // After deleting the object from S3, trigger a Bedrock KB sync so the vector store removes stale chunks.
    await this.client.send(
      new StartIngestionJobCommand({
        knowledgeBaseId: this.knowledgeBaseId,
        dataSourceId: this.dataSourceId,
        description: `Sync after deleting document ${documentId} for user ${userId}`,
      })
    );
  }
}
