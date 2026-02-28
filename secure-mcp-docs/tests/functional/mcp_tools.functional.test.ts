import { describe, expect, test, vi } from "vitest";
import { SignJWT } from "jose";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";

const secret = new TextEncoder().encode("dev-insecure-change-me");

async function buildToken(scope = "docs:search docs:get sources:list") {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ role: "analyst", sid: "session-123", scope })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer("https://auth.example.com")
    .setAudience("secure-mcp-docs")
    .setSubject("user-2")
    .setIssuedAt(now)
    .setExpirationTime(now + 300)
    .setJti(`jti-${Math.random()}`)
    .sign(secret);
}

async function setup() {
  process.env.REQUIRE_MTLS = "true";
  process.env.RATE_LIMIT_PER_MINUTE = "50";
  vi.resetModules();
  const { createApp } = await import("../mcp-server/src/app.js");
  const app = createApp();
  const server = app.listen(0);
  await new Promise<void>((resolve) => server.once("listening", () => resolve()));
  const addr = server.address() as AddressInfo;
  return { server, baseUrl: `http://127.0.0.1:${addr.port}` };
}

async function post(
  baseUrl: string,
  path: string,
  token: string,
  body: unknown,
) {
  const res = await fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-client-cert-verified": "true",
      authorization: `Bearer ${token}`,
      "x-session-id": "session-123",
    },
    body: JSON.stringify(body),
  });
  const json = (await res.json()) as unknown;
  return { status: res.status, json };
}

async function shutdown(server: Server) {
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
}

describe("Functional MCP tools", () => {
  test("search_docs returns ranked snippets", async () => {
    const { server, baseUrl } = await setup();
    try {
      const token = await buildToken();
      const res = await post(baseUrl, "/tools/search_docs", token, { query: "least privilege iam" });
      const body = res.json as { results: unknown[] };
      expect(res.status).toBe(200);
      expect(Array.isArray(body.results)).toBe(true);
      expect(body.results.length).toBeGreaterThan(0);
    } finally {
      await shutdown(server);
    }
  });

  test("get_doc returns a document by uri", async () => {
    const { server, baseUrl } = await setup();
    try {
      const token = await buildToken();
      const res = await post(baseUrl, "/tools/get_doc", token, { uri: "owasp://top10/a01" });
      const body = res.json as { result: { uri: string } };
      expect(res.status).toBe(200);
      expect(body.result.uri).toBe("owasp://top10/a01");
    } finally {
      await shutdown(server);
    }
  });

  test("tool authorization fails when scope is missing", async () => {
    const { server, baseUrl } = await setup();
    try {
      const token = await buildToken("docs:search");
      const res = await post(baseUrl, "/tools/get_doc", token, { uri: "owasp://top10/a01" });
      expect(res.status).toBe(403);
    } finally {
      await shutdown(server);
    }
  });
});
