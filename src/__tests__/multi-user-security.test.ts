import fs from "fs/promises";
import os from "os";
import path from "path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST as registerUser } from "@/app/api/auth/register/route";
import { POST as loginUser } from "@/app/api/auth/login/route";
import { POST as logoutUser } from "@/app/api/auth/logout/route";
import { GET as getMe } from "@/app/api/auth/me/route";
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

function extractCookie(res: Response): string {
  const setCookie = res.headers.get("set-cookie") ?? "";
  const match = setCookie.match(new RegExp(`${SESSION_COOKIE_NAME}=([^;]+)`));
  if (!match?.[1]) throw new Error("Missing session cookie");
  return `${SESSION_COOKIE_NAME}=${match[1]}`;
}

async function createAndAuthUser(
  name: string,
  email: string,
  password: string
): Promise<{ userId: string; cookie: string }> {
  const res = await registerUser(
    new Request("http://localhost/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password }),
    })
  );
  expect(res.status).toBe(201);
  const data = await res.json();
  return { userId: data.user.id as string, cookie: extractCookie(res) };
}

describe("Multi-user privacy, ownership, and session security", () => {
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

  it("rejects unauthenticated requests and forged headers/cookies", async () => {
    const forgedHeaders = {
      "x-demo-user-id": "admin-user",
      Cookie: `${SESSION_COOKIE_NAME}=forged.invalid.signature`,
    };

    expect(
      (await listDocs(new Request("http://localhost/api/documents"))).status
    ).toBe(401);
    expect(
      (
        await listDocs(
          new Request("http://localhost/api/documents", { headers: forgedHeaders })
        )
      ).status
    ).toBe(401);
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
        await postChat(
          new Request("http://localhost/api/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json", ...forgedHeaders },
            body: JSON.stringify({ question: "Hello" }),
          })
        )
      ).status
    ).toBe(401);
    expect(
      (await getMe(new Request("http://localhost/api/auth/me"))).status
    ).toBe(401);
  });

  it("isolates documents, downloads, deletions, ingestion, and chat between User A and User B", async () => {
    const userA = await createAndAuthUser(
      "User A",
      "usera@example.com",
      "PasswordA123!"
    );
    const userB = await createAndAuthUser(
      "User B",
      "userb@example.com",
      "PasswordB123!"
    );

    expect(userA.userId).not.toBe(userB.userId);

    // Concurrent uploads from User A and User B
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
        ["User B handbook covers quarterly onboarding steps."],
        "userb-handbook.txt",
        { type: "text/plain" }
      )
    );

    const [upA, upB] = await Promise.all([
      uploadDocs(
        new Request("http://localhost/api/documents", {
          method: "POST",
          headers: { Cookie: userA.cookie },
          body: formA,
        })
      ),
      uploadDocs(
        new Request("http://localhost/api/documents", {
          method: "POST",
          headers: { Cookie: userB.cookie },
          body: formB,
        })
      ),
    ]);

    expect(upA.status).toBe(201);
    expect(upB.status).toBe(201);
    const docAId = (await upA.json()).documents[0].id as string;
    const docBId = (await upB.json()).documents[0].id as string;

    // User B lists documents -> sees only User B's document, never User A's
    const listB = await (
      await listDocs(
        new Request("http://localhost/api/documents", {
          headers: { Cookie: userB.cookie },
        })
      )
    ).json();
    expect(listB.documents).toHaveLength(1);
    expect(listB.documents[0].id).toBe(docBId);

    // User B requests, downloads, deletes, or re-indexes User A's document -> 404
    expect(
      (
        await getDoc(
          new Request(`http://localhost/api/documents/${docAId}`, {
            headers: { Cookie: userB.cookie },
          }),
          { params: Promise.resolve({ id: docAId }) }
        )
      ).status
    ).toBe(404);

    expect(
      (
        await downloadDoc(
          new Request(`http://localhost/api/documents/${docAId}/download`, {
            headers: { Cookie: userB.cookie },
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
            headers: { Cookie: userB.cookie },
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
              Cookie: userB.cookie,
            },
            body: JSON.stringify({ documentId: docAId }),
          })
        )
      ).status
    ).toBe(404);

    // User A's document is still intact
    expect(
      (
        await getDoc(
          new Request(`http://localhost/api/documents/${docAId}`, {
            headers: { Cookie: userA.cookie },
          }),
          { params: Promise.resolve({ id: docAId }) }
        )
      ).status
    ).toBe(200);

    // User B asks about User A's secret -> no content from Doc A returned
    const chatBRes = await postChat(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: userB.cookie },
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

    // User B passing User A's documentId in documentIds is rejected with 404
    const scopedBypassRes = await postChat(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: userB.cookie },
        body: JSON.stringify({
          question: "launch code",
          documentIds: [docAId],
        }),
      })
    );
    expect(scopedBypassRes.status).toBe(404);

    // User A asks about User A's document -> grounded answer + citation
    const chatARes = await postChat(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: userA.cookie },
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

    // User A logs in again and logs out
    const loginRes = await loginUser(
      new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "usera@example.com",
          password: "PasswordA123!",
        }),
      })
    );
    expect(loginRes.status).toBe(200);

    const logoutRes = await logoutUser();
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.headers.get("set-cookie")).toContain("Max-Age=0");
  });
});
