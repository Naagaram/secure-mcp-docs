import { describe, expect, test } from "vitest";
import type { Request, Response, NextFunction } from "express";
import { SignJWT } from "jose";
import { requireAuth } from "../middleware/auth.js";
import { requireSessionBinding } from "../middleware/session.js";
import { requireMutualTls } from "../middleware/mtls.js";
import { perUserRateLimit } from "../middleware/rateLimit.js";

function makeRes() {
  const res = {
    locals: {},
    statusCode: 200,
    body: null as unknown,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      this.body = payload;
      return this;
    },
  };
  return res as unknown as Response;
}

function makeReq(overrides: Partial<Request> = {}): Request {
  const headers = new Map<string, string>();
  const req = {
    method: "GET",
    path: "/tools/list_sources",
    socket: { authorized: false },
    auth: { sub: "u1", sid: "sid-1", role: "analyst", scope: "sources:list" },
    header(name: string) {
      return headers.get(name.toLowerCase());
    },
    setHeader(name: string, value: string) {
      headers.set(name.toLowerCase(), value);
    },
    ...overrides,
  } as unknown as Request;
  return req;
}

async function buildToken(overrides: Record<string, unknown> = {}) {
  const now = Math.floor(Date.now() / 1000);
  const secret = new TextEncoder().encode("dev-insecure-change-me");
  return new SignJWT({
    role: "analyst",
    sid: "sid-1",
    scope: "docs:search docs:get sources:list",
    ...overrides,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer("https://auth.example.com")
    .setAudience("secure-mcp-docs")
    .setSubject("u1")
    .setIssuedAt(now)
    .setExpirationTime(now + 300)
    .setJti(String(overrides.jti ?? `jti-${Math.random()}`))
    .sign(secret);
}

describe("security middleware", () => {
  test("auth middleware allows multi-request token reuse", async () => {
    const token = await buildToken({ jti: "reuse-1" });
    const req1 = makeReq();
    const req2 = makeReq();
    (req1 as unknown as { setHeader: (n: string, v: string) => void }).setHeader("authorization", `Bearer ${token}`);
    (req2 as unknown as { setHeader: (n: string, v: string) => void }).setHeader("authorization", `Bearer ${token}`);

    const res1 = makeRes();
    const res2 = makeRes();
    let next1 = false;
    let next2 = false;

    await requireAuth(req1, res1, (() => {
      next1 = true;
    }) as NextFunction);
    await requireAuth(req2, res2, (() => {
      next2 = true;
    }) as NextFunction);

    expect(next1).toBe(true);
    expect(next2).toBe(true);
  });

  test("auth middleware blocks replayed request nonce", async () => {
    const token = await buildToken({ jti: "nonce-replay-1" });
    const req1 = makeReq();
    const req2 = makeReq();
    (req1 as unknown as { setHeader: (n: string, v: string) => void }).setHeader("authorization", `Bearer ${token}`);
    (req2 as unknown as { setHeader: (n: string, v: string) => void }).setHeader("authorization", `Bearer ${token}`);
    (req1 as unknown as { setHeader: (n: string, v: string) => void }).setHeader("x-request-nonce", "abc123");
    (req2 as unknown as { setHeader: (n: string, v: string) => void }).setHeader("x-request-nonce", "abc123");

    const res1 = makeRes();
    const res2 = makeRes();
    let next1 = false;
    let next2 = false;

    await requireAuth(req1, res1, (() => {
      next1 = true;
    }) as NextFunction);
    await requireAuth(req2, res2, (() => {
      next2 = true;
    }) as NextFunction);

    expect(next1).toBe(true);
    expect(next2).toBe(false);
    expect((res2 as unknown as { statusCode: number }).statusCode).toBe(401);
  });

  test("session binding rejects mismatch", () => {
    const req = makeReq();
    (req as unknown as { setHeader: (n: string, v: string) => void }).setHeader("x-session-id", "wrong");
    const res = makeRes();
    let called = false;
    requireSessionBinding(req, res, (() => {
      called = true;
    }) as NextFunction);
    expect(called).toBe(false);
    expect((res as unknown as { statusCode: number }).statusCode).toBe(401);
  });

  test("mTLS rejects unverified clients", () => {
    const req = makeReq();
    const res = makeRes();
    let called = false;
    requireMutualTls(req, res, (() => {
      called = true;
    }) as NextFunction);
    expect(called).toBe(false);
    expect((res as unknown as { statusCode: number }).statusCode).toBe(401);
  });

  test("rate limiter blocks after threshold", () => {
    const req = makeReq();
    let passed = 0;
    for (let i = 0; i < 60; i += 1) {
      const res = makeRes();
      perUserRateLimit(req, res, (() => {
        passed += 1;
      }) as NextFunction);
    }

    const blocked = makeRes();
    let nextCalled = false;
    perUserRateLimit(req, blocked, (() => {
      nextCalled = true;
    }) as NextFunction);

    expect(passed).toBe(60);
    expect(nextCalled).toBe(false);
    expect((blocked as unknown as { statusCode: number }).statusCode).toBe(429);
  });
});
