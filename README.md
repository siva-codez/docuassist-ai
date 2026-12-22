# DocuMind AI — AWS-Powered AI Document Assistant

A production-oriented Retrieval-Augmented Generation (RAG) Document Assistant built with **Next.js (App Router)**, **TypeScript**, **Material UI (MUI)**, **AWS SDK v3**, **Amazon Bedrock**, **Docker**, and **AWS CDK**.

The application runs **100% locally** using local storage and a local extractive RAG engine without requiring AWS resources or Docker, while providing clean provider interfaces and ready-to-wire AWS S3, Bedrock Knowledge Bases, Docker, CDK, and GitHub Actions definitions for future AWS deployment.

---

## 1. Project Overview

DocuMind AI enables users to:
- Upload documents (`.pdf`, `.txt`, `.md`, `.png`, `.jpg`, `.jpeg`, `.webp`) via drag-and-drop or file picker.
- Store, search, filter, preview, download, re-index, and delete documents.
- Process and chunk text documents for retrieval-augmented question answering.
- Ask questions and follow-up questions in a conversational AI Assistant with Markdown rendering.
- Inspect grounded **source citations** (document name, ID, page/chunk reference, relevance score, and exact excerpt).

---

## 2. Architecture

The codebase separates HTTP routing, business logic, document processing, and cloud/local providers behind TypeScript interfaces:

```text
UI (MUI App Router Pages)
  └──► API Route Handlers (/api/documents, /api/ingestion, /api/chat, /api/health)
         └──► Services (DocumentService, IngestionService, ChatService)
                ├──► StorageProvider     (LocalStorageProvider | S3StorageProvider)
                ├──► IngestionProvider   (LocalIngestionProvider | BedrockIngestionProvider)
                └──► AiProvider          (LocalRagProvider | BedrockRagProvider)
```

- **Local Mode (`APP_ENV=development`)**: Files are stored under `.local-data/documents/users/{userId}/{documentId}/{filename}`, metadata/chunks under `.local-data/metadata/` and `.local-data/index/`, and answers are grounded using TF-IDF/keyword retrieval (`LocalRagProvider`).
- **Future AWS Mode**: Switch `STORAGE_PROVIDER=s3`, `INGESTION_PROVIDER=bedrock`, and `AI_PROVIDER=bedrock` without changing any service or UI code.

---

## 3. Technology Stack

- **Frontend**: Next.js 15 (App Router), React 19, TypeScript, Material UI (MUI v6), Lucide React, React Markdown (`remark-gfm`)
- **Backend**: Next.js Route Handlers, Zod validation, AWS SDK for JavaScript v3 (`@aws-sdk/client-s3`, `@aws-sdk/client-bedrock-agent`, `@aws-sdk/client-bedrock-agent-runtime`)
- **Document Parsing**: `pdf-parse` (PDF), UTF-8 reader (`.txt`, `.md`), `ImageOcrProcessor` extension point (images)
- **Testing**: Vitest
- **DevOps & IaC**: Docker (multi-stage standalone build), GitHub Actions (CI + manual OIDC deploy), AWS CDK (TypeScript)

---

## 4. Project Structure

```text
.
├── .github/workflows/
│   ├── ci.yml                  # Lint, typecheck, test, and Next.js build
│   └── deploy.yml              # Manual OIDC deployment template (future phase)
├── infra/                      # AWS CDK TypeScript project
│   ├── bin/app.ts
│   ├── lib/documind-stack.ts
│   ├── cdk.json
│   ├── package.json
│   └── tsconfig.json
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── chat/route.ts
│   │   │   ├── documents/route.ts
│   │   │   ├── documents/[id]/route.ts
│   │   │   ├── documents/[id]/download/route.ts
│   │   │   ├── health/route.ts
│   │   │   ├── ingestion/route.ts
│   │   │   └── ingestion/[jobId]/route.ts
│   │   ├── assistant/page.tsx
│   │   ├── dashboard/page.tsx
│   │   ├── documents/page.tsx
│   │   ├── settings/page.tsx
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/
│   │   ├── chat/ChatInterface.tsx
│   │   ├── citations/CitationList.tsx
│   │   ├── documents/DocumentManager.tsx
│   │   ├── documents/DocumentUploader.tsx
│   │   ├── layout/AppShell.tsx
│   │   ├── layout/ThemeRegistry.tsx
│   │   └── ui/StatusChip.tsx
│   ├── lib/
│   │   ├── ai/                 # AiProvider, LocalRagProvider, BedrockRagProvider
│   │   ├── config/             # Zod-validated environment configuration
│   │   ├── document-processing/# PDF/TXT/MD extractor, chunker, OCR interface
│   │   ├── ingestion/          # IngestionProvider, Local & Bedrock implementations
│   │   ├── storage/            # StorageProvider, Local, S3, and LocalMetadataStore
│   │   ├── utils/              # Safe logger, rate limiter, demo auth helper
│   │   └── validation/         # File/MIME/path-traversal & Zod schemas
│   ├── services/               # DocumentService, IngestionService, ChatService
│   ├── types/                  # Domain types & module declarations
│   └── __tests__/              # Vitest unit & API integration tests
├── Dockerfile
├── .dockerignore
├── .env.example
├── .gitignore
├── next.config.ts
├── package.json
├── tsconfig.json
└── vitest.config.ts
```

---

## 5. Local Installation

1. Ensure **Node.js 20+** (tested on Node `v22.17.1`) and **npm** are installed.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Copy `.env.example` to `.env.local` (optional — defaults already run in local mode):
   ```bash
   cp .env.example .env.local
   ```

---

## 6. Environment Configuration

See `.env.example`:

| Variable | Default (Local) | Description |
| :--- | :--- | :--- |
| `APP_ENV` | `development` | `development \| test \| staging \| production` |
| `NEXT_PUBLIC_APP_NAME` | `DocuMind AI` | Display name |
| `STORAGE_PROVIDER` | `local` | `local` or `s3` |
| `AI_PROVIDER` | `local` | `local` or `bedrock` |
| `INGESTION_PROVIDER` | `local` | `local` or `bedrock` |
| `LOCAL_STORAGE_DIR` | `.local-data` | Local storage root (gitignored) |
| `DEMO_USER_ID` | `demo-user` | Scoped user ID in demo mode |
| `MAX_UPLOAD_SIZE_MB` | `20` | Max file size in MB |
| `AWS_REGION` | `us-east-1` | AWS region for SDK v3 |
| `DOCUMENTS_BUCKET` | _(empty)_ | Required when `STORAGE_PROVIDER=s3` |
| `KNOWLEDGE_BASE_ID` | _(empty)_ | Required when `AI_PROVIDER=bedrock` or `INGESTION_PROVIDER=bedrock` |
| `DATA_SOURCE_ID` | _(empty)_ | Required when `INGESTION_PROVIDER=bedrock` |
| `BEDROCK_MODEL_ARN` | _(empty)_ | Required when `AI_PROVIDER=bedrock` |

---

## 7. Running the Application Without Docker

Start the development server:
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) (redirects to `/dashboard`).

For a local production build:
```bash
npm run build
npm run start
```

---

## 8. Testing Instructions

Run all checks locally without Docker or AWS credentials:
```bash
npm run lint
npm run typecheck
npm test
npm run build
```

---

## 9. Docker Build & Run Instructions (For Future Use on a Working Docker Host)

> **Note:** Dockerfiles are provided and structurally validated, without running containers locally.

Build the production image:
```bash
docker build -t documind-ai:latest .
```

Run locally with local storage mode:
```bash
docker run --rm -p 3000:3000 \
  -e APP_ENV=production \
  -e STORAGE_PROVIDER=local \
  -e AI_PROVIDER=local \
  -e INGESTION_PROVIDER=local \
  documind-ai:latest
```

Verify container health:
```bash
curl http://localhost:3000/api/health
```

---

## 10. AWS Services Architecture (Future Deployment)

- **Amazon S3**: Private, SSE-S3 encrypted bucket storing files under `documents/users/{userId}/{documentId}/{filename}`.
- **Amazon Bedrock Knowledge Bases**: Indexes S3 `documents/` prefix using a Bedrock embedding model and vector store (OpenSearch Serverless or S3 Vectors).
- **Amazon Bedrock `RetrieveAndGenerate`**: Retrieves relevant chunks and synthesizes grounded answers with citations.
- **ECS Fargate + ALB**: Runs the standalone Next.js container behind an Application Load Balancer with `/api/health` target group checks and IAM Task Roles (no static AWS keys).
- **Amazon ECR & CloudWatch**: Container registry with image scanning and `/ecs/documind-ai` log group.

---

## 11. Bedrock Configuration Prerequisites

Before switching `AI_PROVIDER=bedrock` and `INGESTION_PROVIDER=bedrock`:
1. Enable model access in the Amazon Bedrock console for your embedding model (e.g., `amazon.titan-embed-text-v2:0`) and foundation model (e.g., `anthropic.claude-3-5-sonnet-20241022-v2:0`).
2. Provision a supported vector store (e.g., an OpenSearch Serverless collection or S3 Vectors index) if creating the Knowledge Base via CDK `CfnKnowledgeBase`, or create the Knowledge Base in the Bedrock Console and pass its `KNOWLEDGE_BASE_ID` and `DATA_SOURCE_ID` as environment variables.

---

## 12. CDK Infrastructure Explanation (`infra/`)

`infra/lib/documind-stack.ts` defines:
- Private S3 bucket (`BlockPublicAccess.BLOCK_ALL`, `enforceSSL: true`, `S3_MANAGED` encryption)
- ECR repository (`imageScanOnPush: true`)
- VPC (2 AZs, 1 NAT Gateway) & CloudWatch Log Group
- ECS Fargate cluster + `ApplicationLoadBalancedFargateService` with `/api/health` health check and least-privilege IAM Task Role
- Conditional `bedrock.CfnKnowledgeBase` and `bedrock.CfnDataSource` (enabled when `OpenSearchCollectionArn` parameter is supplied)
- GitHub Actions OIDC provider and least-privilege `GitHubActionsDeployRole`

Validate CDK TypeScript and CloudFormation synthesis locally (without deploying):
```bash
npm --prefix infra run build
npm --prefix infra run synth
```

---

## 13. GitHub Actions CI/CD

- **`.github/workflows/ci.yml`**: Runs automatically on `push` and `pull_request` to `main`/`master` (lint, typecheck, Vitest tests, Next.js build) with zero AWS secrets required.
- **`.github/workflows/deploy.yml`**: Configured strictly for manual `workflow_dispatch` (requiring `DEPLOY` confirmation) using GitHub OIDC (`aws-actions/configure-aws-credentials@v4`).

### Activating Future AWS Deployment
1. Deploy `DocuMindStack` via CDK in your target AWS account.
2. Set GitHub repository variables: `AWS_DEPLOY_ROLE_ARN`, `AWS_REGION`, `ECR_REPOSITORY`, `ECS_CLUSTER_NAME`, `ECS_SERVICE_NAME`.
3. Trigger **Deploy to AWS** manually from the GitHub Actions tab.

---

## 14. Security Considerations

- **Server-side validation**: Extension, MIME type, file size (`MAX_UPLOAD_SIZE_MB`), and Zod schema validation on all API inputs.
- **Path traversal protection**: Filenames are sanitized and all local/S3 path segments are validated with `assertSafePathSegment` and canonical root containment checks.
- **Private storage & least privilege**: S3 blocks all public access and enforces TLS + encryption at rest; ECS uses IAM Task Roles and GitHub Actions uses OIDC.
- **Safe logging & rate limiting**: Logs redact secret-like keys; `/api/documents` and `/api/chat` include an `apiRateLimiter` extension point.
- **Demo Authentication Limitation**: In local/demo mode, requests are scoped to `DEMO_USER_ID` (`src/lib/utils/auth.ts`). **Do not expose this demo auth pattern to public users in production** — integrate Amazon Cognito, Auth0, or ALB OIDC authentication and derive `userId` from verified JWT claims.

---

## 15. Current Limitations

- **Image OCR & Visual Q&A**: `.png`, `.jpg`, `.jpeg`, and `.webp` files are validated, stored, and previewable, and marked `unsupported_ocr` in local mode via `NoopImageOcrProcessor`. Actual OCR / visual question answering is **not** implemented in local mode and requires plugging in Amazon Textract or a multimodal Bedrock model.
- **Scanned PDFs**: PDFs without selectable text (image-only scans) cannot be text-extracted without an OCR integration.
- **Local Retrieval**: `LocalRagProvider` uses extractive keyword/TF-IDF scoring rather than dense vector embeddings; full semantic RAG requires Amazon Bedrock Knowledge Bases.
