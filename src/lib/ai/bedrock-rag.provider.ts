import {
  BedrockAgentRuntimeClient,
  RetrieveAndGenerateCommand,
} from "@aws-sdk/client-bedrock-agent-runtime";
import { getConfig } from "@/lib/config/env";
import type { Citation } from "@/types";
import type { AiAnswerResult, AiProvider, AiQueryParams } from "./types";

export class BedrockRagProvider implements AiProvider {
  readonly providerName = "bedrock" as const;
  private readonly client: BedrockAgentRuntimeClient;
  private readonly knowledgeBaseId: string;
  private readonly modelArn: string;

  constructor(options?: {
    region?: string;
    knowledgeBaseId?: string;
    modelArn?: string;
    client?: BedrockAgentRuntimeClient;
  }) {
    const cfg = getConfig();
    this.knowledgeBaseId = options?.knowledgeBaseId ?? cfg.KNOWLEDGE_BASE_ID;
    this.modelArn = options?.modelArn ?? cfg.BEDROCK_MODEL_ARN;

    if (!this.knowledgeBaseId || !this.modelArn) {
      throw new Error(
        "KNOWLEDGE_BASE_ID and BEDROCK_MODEL_ARN are required for BedrockRagProvider"
      );
    }

    this.client =
      options?.client ??
      new BedrockAgentRuntimeClient({
        region: options?.region ?? cfg.AWS_REGION,
        maxAttempts: 3,
      });
  }

  async generateAnswer(params: AiQueryParams): Promise<AiAnswerResult> {
    const historyContext =
      params.history && params.history.length > 0
        ? `Previous conversation:\n${params.history
            .slice(-6)
            .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.content}`)
            .join("\n")}\n\nCurrent question: ${params.question}`
        : params.question;

    const response = await this.client.send(
      new RetrieveAndGenerateCommand({
        input: { text: historyContext },
        retrieveAndGenerateConfiguration: {
          type: "KNOWLEDGE_BASE",
          knowledgeBaseConfiguration: {
            knowledgeBaseId: this.knowledgeBaseId,
            modelArn: this.modelArn,
            retrievalConfiguration: {
              vectorSearchConfiguration: {
                numberOfResults: 5,
                filter: {
                  equals: {
                    key: "userId",
                    value: params.userId,
                  },
                },
              },
            },
          },
        },
      })
    );

    const citations: Citation[] = [];
    const expectedPrefix = `documents/users/${params.userId}/`;
    for (const citation of response.citations ?? []) {
      for (const ref of citation.retrievedReferences ?? []) {
        const s3Uri = ref.location?.s3Location?.uri;
        if (s3Uri && !s3Uri.includes(expectedPrefix)) {
          continue;
        }
        const uriParts = s3Uri ? s3Uri.split("/") : [];
        const documentName =
          uriParts[uriParts.length - 1] || "Bedrock Source Document";
        const documentId =
          uriParts.length >= 2 ? uriParts[uriParts.length - 2] : s3Uri ?? "bedrock";

        if (
          params.documentIds &&
          params.documentIds.length > 0 &&
          !params.documentIds.includes(documentId)
        ) {
          continue;
        }

        const pageMeta = ref.metadata?.["x-amz-bedrock-kb-document-page-number"];
        const pageNumber =
          typeof pageMeta === "number"
            ? pageMeta
            : typeof pageMeta === "string" && !Number.isNaN(Number(pageMeta))
              ? Number(pageMeta)
              : undefined;

        const excerpt = ref.content?.text?.trim();
        if (!excerpt) continue;

        citations.push({
          documentId,
          documentName,
          excerpt,
          s3Uri,
          sourceLocation: s3Uri,
          pageNumber,
        });
      }
    }

    const answer =
      response.output?.text?.trim() ||
      "No grounded answer was returned by Amazon Bedrock Knowledge Bases.";

    return {
      answer,
      citations,
      provider: "bedrock",
      grounded: citations.length > 0,
    };
  }
}
