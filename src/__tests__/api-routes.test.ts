import fs from "fs/promises";
import os from "os";
import path from "path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET as getHealth } from "@/app/api/health/route";
import { POST as registerUser } from "@/app/api/auth/register/route";
import { GET as listDocs, POST as uploadDocs } from "@/app/api/documents/route";
import { DELETE as deleteDoc } from "@/app/api/documents/[id]/route";
import { POST as postChat } from "@/app/api/chat/route";
import { SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { getConfig } from "@/lib/config/env";

function extractCookieHeader(res: Response): string {
  const setCookie = res.headers.get("set-cookie") ?? "";
  const match = setCookie.match(new RegExp(`${SESSION_COOKIE_NAME}=([^;]+)`));
  if (!match?.[1]) throw new Error("Missing session cookie");
  return `${SESSION_COOKIE_NAME}=${match[1]}`;
}

describe("API Route Handlers", () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "documind-api-"));
    process.env.APP_ENV = "test";
    process.env.STORAGE_PROVIDER = "local";
    process.env.AI_PROVIDER = "local";
    process.env.INGESTION_PROVIDER = "local";
    process.env.LOCAL_STORAGE_DIR = tempDir;
    process.env.AUTH_SECRET = "test-secret-key-at-least-32-characters-long";
    getConfig(true);
  });

  afterEach(async () => {
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it("GET /api/health returns ok and provider info", async () => {
    const res = await getHealth();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.status).toBe("ok");
    expect(json.providers).toEqual({
      storage: "local",
      ai: "local",
      ingestion: "local",
    });
  });

  it("authenticated POST /api/documents, GET /api/documents, POST /api/chat, and DELETE /api/documents/[id] work end-to-end", async () => {
    const regRes = await registerUser(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "API Test User",
          email: "apitest@example.com",
          password: "StrongPassword123!",
        }),
      })
    );
    expect(regRes.status).toBe(201);
    const cookie = extractCookieHeader(regRes);

    const form = new FormData();
    const file = new File(
      ["ECS Fargate runs the Next.js container behind an Application Load Balancer."],
      "deployment.txt",
      { type: "text/plain" }
    );
    form.append("files", file);

    const uploadRes = await uploadDocs(
      new Request("http://localhost/api/documents", {
        method: "POST",
        headers: { Cookie: cookie },
        body: form,
      })
    );
    expect(uploadRes.status).toBe(201);
    const uploadJson = await uploadRes.json();
    expect(uploadJson.documents).toHaveLength(1);
    const docId = uploadJson.documents[0].id as string;

    const listRes = await listDocs(
      new Request("http://localhost/api/documents", {
        headers: { Cookie: cookie },
      })
    );
    expect(listRes.status).toBe(200);
    const listJson = await listRes.json();
    expect(listJson.stats.total).toBe(1);
    expect(listJson.stats.indexed).toBe(1);

    const chatRes = await postChat(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify({
          question: "How does ECS Fargate run the container?",
        }),
      })
    );
    expect(chatRes.status).toBe(200);
    const chatJson = await chatRes.json();
    expect(chatJson.message.grounded).toBe(true);
    expect(chatJson.message.citations.length).toBeGreaterThan(0);
    expect(chatJson.message.content).not.toContain("local keyword retrieval mode");
    expect(chatJson.message.content).not.toContain("AI_PROVIDER=bedrock");

    const delRes = await deleteDoc(
      new Request(`http://localhost/api/documents/${docId}`, {
        method: "DELETE",
        headers: { Cookie: cookie },
      }),
      { params: Promise.resolve({ id: docId }) }
    );
    expect(delRes.status).toBe(200);
  });
});
