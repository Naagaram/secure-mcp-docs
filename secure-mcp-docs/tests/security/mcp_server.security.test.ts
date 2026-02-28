import { describe, expect, test, beforeEach, vi } from "vitest";
import { SignJWT } from "jose";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";

const secret = new TextEncoder().encode("dev-insecure-change-me");

async function buildToken(overrides: Record<string, unknown> = {}) {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({
    role: "analyst",
    sid: "session-123",
    scope: "docs:search docs:get sources:list",
    ...overrides,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer("https://auth.example.com")
    .setAudience("secure-mcp-docs")
    .setSubject("user-1")
    .setIssuedAt(now)
    .setExpirationTime(now + 300)
    .setJti(String(overrides.jti ?? `jti-${Math.random()}`))
    .sign(secret);
}

async function setup() {
  process.env.REQUIRE_MTLS = "true";
  process.env.RATE_LIMIT_PER_MINUTE = "2";
  vi.resetModules();
  const { createApp } = await import("../../mcp-server/src/app.js");
  const app = createApp();
  const server = app.listen(0);
  await new Promise<void>((resolve) => server.once("listening", () => resolve()));
  const addr = server.address() as AddressInfo;
  return { server, baseUrl: `http://127.0.0.1:${addr.port}` };
}

async function call(
  baseUrl: string,
  path: string,
  token: string,
  sessionId: string,
  mtls = true,
) {
  const headers: Record<string, string> = {
    authorization: `Bearer ${token}`,
    "x-session-id": sessionId,
  };
  if (mtls) headers["x-client-cert-verified"] = "true";
  const res = await fetch(`${baseUrl}${path}`, { method: "GET", headers });
  return res;
}

async function shutdown(server: Server) {
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
}

describe("MCP server security", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("rejects requests without mTLS marker", async () => {
    const { server, baseUrl } = await setup();
    try {
      const token = await buildToken();
      const res = await call(baseUrl, "/tools/list_sources", token, "session-123", false);
      expect(res.status).toBe(401);
    } finally {
      await shutdown(server);
    }
  });

  test("rejects invalid session binding", async () => {
    const { server, baseUrl } = await setup();
    try {
      const token = await buildToken();
      const res = await call(baseUrl, "/tools/list_sources", token, "wrong-session");
      expect(res.status).toBe(401);
    } finally {
      await shutdown(server);
    }
  });

  test("detects token replay", async () => {
    const { server, baseUrl } = await setup();
    try {
      const token = await buildToken({ jti: "replay-1" });
      const first = await call(baseUrl, "/tools/list_sources", token, "session-123");
      const second = await call(baseUrl, "/tools/list_sources", token, "session-123");
      expect(first.status).toBe(200);
      expect(second.status).toBe(401);
    } finally {
      await shutdown(server);
    }
  });

  test("enforces rate limit", async () => {
    const { server, baseUrl } = await setup();
    try {
      const token1 = await buildToken();
      const token2 = await buildToken();
      const token3 = await buildToken();
      const r1 = await call(baseUrl, "/tools/list_sources", token1, "session-123");
      const r2 = await call(baseUrl, "/tools/list_sources", token2, "session-123");
      const r3 = await call(baseUrl, "/tools/list_sources", token3, "session-123");
      expect(r1.status).toBe(200);
      expect(r2.status).toBe(200);
      expect(r3.status).toBe(429);
    } finally {
      await shutdown(server);
    }
  });
});
