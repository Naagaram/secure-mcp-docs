import { describe, expect, test } from "vitest";
import type { Request, Response, NextFunction } from "express";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { listSources, searchDocs, getDoc } from "../tools/store.js";
import { requireScope } from "../middleware/authorize.js";

describe("functional MCP tool logic", () => {
  test("list_sources returns known providers", () => {
    const sources = listSources();
    expect(Array.isArray(sources)).toBe(true);
    expect(sources.length).toBeGreaterThan(0);
    expect(sources).toContain("AWS");
  });

  test("search_docs returns ranked snippets", () => {
    const results = searchDocs("least privilege iam", "public");
    expect(results.length).toBeGreaterThan(0);
    expect(results[0]?.content.toLowerCase()).toContain("least privilege");
  });

  test("search_docs returns empty for unrelated queries", () => {
    const results = searchDocs("qzxvplm trnqwyk jhfdsa", "public");
    expect(results.length).toBe(0);
  });

  test("get_doc returns document by uri", () => {
    const doc = getDoc("owasp://top10/a01", "public");
    expect(doc).not.toBeNull();
    expect(doc?.uri).toBe("owasp://top10/a01");
  });

  test("search_docs loads ingested chunks from JSONL store", () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "secure-mcp-docs-"));
    const storePath = path.join(tempDir, "chunks.jsonl");
    const line = JSON.stringify({
      metadata: {
        id: "okta:admin:blocklist:0",
        source: "Okta",
        product: "Admin Console",
        category: "identity",
        url: "https://developer.okta.com/docs/",
        last_updated: "2026-02-28T00:00:00Z",
        trust_score: 0.96,
        classification: "public",
      },
      content: "To configure a global block list in Okta, open Security settings and apply network zone deny policies.",
      embedding: [0.1, 0.2, 0.3],
    });
    fs.writeFileSync(storePath, `${line}\n`, "utf8");
    process.env.CHUNK_STORE_PATH = storePath;

    const results = searchDocs("how to add global block list in okta", "public");
    expect(results.some((r) => r.uri === "chunk://okta:admin:blocklist:0")).toBe(true);
  });

  test("scope middleware denies missing scope", () => {
    const mw = requireScope("docs:get");
    const req = {
      auth: { role: "analyst", scope: "docs:search", sub: "u1", sid: "s1" },
    } as unknown as Request;
    const res = {
      locals: {},
      statusCode: 200,
      status(code: number) {
        this.statusCode = code;
        return this;
      },
      json() {
        return this;
      },
    } as unknown as Response;

    let called = false;
    mw(req, res, (() => {
      called = true;
    }) as NextFunction);

    expect(called).toBe(false);
    expect((res as unknown as { statusCode: number }).statusCode).toBe(403);
  });
});
