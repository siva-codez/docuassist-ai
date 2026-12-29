import fs from "fs/promises";
import os from "os";
import path from "path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET as listDocs, POST as uploadDocs } from "@/app/api/documents/route";
import {
  DELETE as deleteDoc,
  GET as getDoc,
} from "@/app/api/documents/[id]/route";
import { GET as downloadDoc } from "@/app/api/documents/[id]/download/route";
import { POST as triggerIngestion } from "@/app/api/ingestion/route";
import { POST as postChat } from "@/app/api/chat/route";
import { SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { getConfig } from "@/lib/config/env";

function extractCookieHeader(res: Response): string {
  const setCookie = res.headers.get("set-cookie") ?? "";
  const match = setCookie.match(new RegExp(`${SESSION_COOKIE_NAME}=([^;]+)`));
  if (!match?.[1]) throw new Error("Missing session cookie");
  return `${SESSION_COOKIE_NAME}=${match[1]}`;
}

describe("Multi-visitor privacy, ownership, and session isolation", () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "documind-sec-"));
    process.env.APP_ENV = "test";
    process.env.STORAGE_PROVIDER = "local";
    process.env.AI_PROVIDER = "local";
    process.env.INGESTION_PROVIDER = "local";
    process.env.LOCAL_STORAGE_DIR = tempDir;
    process.env.AUTH_SECRET = "multi-user-security-test-secret-32chars";
    getConfig(true);
  });

  afterEach(async () => {
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it("rejects direct document/ingestion access without a valid session or with forged headers/cookies", async () => {
    const forgedHeaders = {
      "x-demo-user-id": "admin-user",
      Cookie: `${SESSION_COOKIE_NAME}=forged.invalid.signature`,
    };

    expect(
      (
        await getDoc(
          new Request("http://localhost/api/documents/doc-1", {
            headers: forgedHeaders,
          }),
          { params: Promise.resolve({ id: "doc-1" }) }
        )
      ).status
    ).toBe(401);

    expect(
      (
        await downloadDoc(
          new Request("http://localhost/api/documents/doc-1/download", {
            headers: forgedHeaders,
          }),
          { params: Promise.resolve({ id: "doc-1" }) }
        )
      ).status
    ).toBe(401);

    expect(
      (
        await deleteDoc(
          new Request("http://localhost/api/documents/doc-1", {
            method: "DELETE",
            headers: forgedHeaders,
          }),
          { params: Promise.resolve({ id: "doc-1" }) }
        )
      ).status
    ).toBe(401);

    expect(
      (
        await triggerIngestion(
          new Request("http://localhost/api/ingestion", {
            method: "POST",
            headers: { "Content-Type": "application/json", ...forgedHeaders },
            body: JSON.stringify({ documentId: "doc-1" }),
          })
        )
      ).status
    ).toBe(401);
  });

  it("isolates documents, downloads, deletions, ingestion, and chat between Visitor A and Visitor B", async () => {
    // Visitor A uploads Document A (auto-receives Visitor A's signed HttpOnly cookie)
    const formA = new FormData();
    formA.append(
      "files",
      new File(
        ["Confidential Project Alpha launch code is ORION-9942."],
        "alpha-secret.txt",
        { type: "text/plain" }
      )
    );
    const formB = new FormData();
    formB.append(
      "files",
      new File(
        ["Visitor B handbook covers quarterly onboarding steps."],
        "visitorb-handbook.txt",
        { type: "text/plain" }
      )
    );

    const [upA, upB] = await Promise.all([
      uploadDocs(
        new Request("http://localhost/api/documents", {
          method: "POST",
          body: formA,
        })
      ),
      uploadDocs(
        new Request("http://localhost/api/documents", {
          method: "POST",
          body: formB,
        })
      ),
    ]);

    expect(upA.status).toBe(201);
    expect(upB.status).toBe(201);
    const cookieA = extractCookieHeader(upA);
    const cookieB = extractCookieHeader(upB);
    expect(cookieA).not.toBe(cookieB);

    const docAId = (await upA.json()).documents[0].id as string;
    const docBId = (await upB.json()).documents[0].id as string;

    // A brand-new Visitor C opening /api/documents sees 0 documents
    const listC = await listDocs(new Request("http://localhost/api/documents"));
    expect(listC.status).toBe(200);
    const listCJson = await listC.json();
    expect(listCJson.documents).toHaveLength(0);

    // Visitor B lists documents -> sees only Visitor B's document, never Visitor A's
    const listB = await (
      await listDocs(
        new Request("http://localhost/api/documents", {
          headers: { Cookie: cookieB },
        })
      )
    ).json();
    expect(listB.documents).toHaveLength(1);
    expect(listB.documents[0].id).toBe(docBId);

    // Visitor B cannot get, download, delete, or re-index Visitor A's document -> 404
    expect(
      (
        await getDoc(
          new Request(`http://localhost/api/documents/${docAId}`, {
            headers: { Cookie: cookieB },
          }),
          { params: Promise.resolve({ id: docAId }) }
        )
      ).status
    ).toBe(404);

    expect(
      (
        await downloadDoc(
          new Request(`http://localhost/api/documents/${docAId}/download`, {
            headers: { Cookie: cookieB },
          }),
          { params: Promise.resolve({ id: docAId }) }
        )
      ).status
    ).toBe(404);

    expect(
      (
        await deleteDoc(
          new Request(`http://localhost/api/documents/${docAId}`, {
            method: "DELETE",
            headers: { Cookie: cookieB },
          }),
          { params: Promise.resolve({ id: docAId }) }
        )
      ).status
    ).toBe(404);

    expect(
      (
        await triggerIngestion(
          new Request("http://localhost/api/ingestion", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Cookie: cookieB,
            },
            body: JSON.stringify({ documentId: docAId }),
          })
        )
      ).status
    ).toBe(404);

    // Visitor A's document remains intact
    expect(
      (
        await getDoc(
          new Request(`http://localhost/api/documents/${docAId}`, {
            headers: { Cookie: cookieA },
          }),
          { params: Promise.resolve({ id: docAId }) }
        )
      ).status
    ).toBe(200);

    // Visitor B asks about Visitor A's secret -> no content from Doc A returned
    const chatBRes = await postChat(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookieB },
        body: JSON.stringify({
          question: "What is the Confidential Project Alpha launch code ORION-9942?",
        }),
      })
    );
    expect(chatBRes.status).toBe(200);
    const chatBJson = await chatBRes.json();
    expect(chatBJson.message.grounded).toBe(false);
    expect(chatBJson.message.content).not.toContain("ORION-9942");
    expect(chatBJson.message.citations).toHaveLength(0);

    // Visitor B passing Visitor A's documentId in documentIds is rejected with 404
    const scopedBypassRes = await postChat(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookieB },
        body: JSON.stringify({
          question: "launch code",
          documentIds: [docAId],
        }),
      })
    );
    expect(scopedBypassRes.status).toBe(404);

    // Visitor A asks about Visitor A's document -> grounded answer + citation
    const chatARes = await postChat(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookieA },
        body: JSON.stringify({
          question: "What is the Project Alpha launch code?",
        }),
      })
    );
    expect(chatARes.status).toBe(200);
    const chatAJson = await chatARes.json();
    expect(chatAJson.message.grounded).toBe(true);
    expect(chatAJson.message.content).toContain("ORION-9942");
    expect(chatAJson.message.citations[0].documentName).toBe("alpha-secret.txt");
  });
});
