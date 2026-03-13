import fs from "node:fs";
import path from "node:path";
import { Router } from "express";
import { z } from "zod";
import { requireScope } from "../middleware/authorize.js";
import { auditToolCall } from "../security/audit.js";
import { getDoc, listSources, searchDocs } from "../tools/store.js";
import { getIngestStatus, runIngestAll } from "./ingestRunner.js";

const searchSchema = z.object({ query: z.string().min(1).max(512) });

function storeStats() {
  const storePath = path.resolve(process.cwd(), process.env.CHUNK_STORE_PATH ?? "../data/chunks.jsonl");
  if (!fs.existsSync(storePath)) {
    return { storePath, exists: false, chunkCount: 0 };
  }

  const raw = fs.readFileSync(storePath, "utf8");
  const chunkCount = raw
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean).length;
  const stat = fs.statSync(storePath);

  return {
    storePath,
    exists: true,
    chunkCount,
    lastModified: stat.mtime.toISOString(),
  };
}

export function createAdminRouter(): Router {
  const router = Router();

  router.get("/health", (req, res) => {
    auditToolCall(req, "admin.health", "allow");
    res.json({
      status: "ok",
      sources: listSources(),
      store: storeStats(),
      ingest: getIngestStatus(),
      timestamp: new Date().toISOString(),
    });
  });

  router.get("/sources", requireScope("sources:list"), (req, res) => {
    const sources = listSources();
    auditToolCall(req, "admin.sources", "allow", `source_count=${sources.length}`);
    res.json({ sources });
  });

  router.post("/search", requireScope("docs:search"), (req, res) => {
    const parsed = searchSchema.safeParse(req.body);
    if (!parsed.success) {
      auditToolCall(req, "admin.search", "deny", "invalid payload");
      res.status(400).json({ error: "invalid payload" });
      return;
    }

    const max = String(res.locals.maxClassification ?? "public");
    const results = searchDocs(parsed.data.query, max);
    auditToolCall(req, "admin.search", "allow", `result_count=${results.length}`);
    res.json({ results });
  });

  router.get("/doc", requireScope("docs:get"), (req, res) => {
    const uri = String(req.query.uri ?? "").trim();
    if (!uri) {
      auditToolCall(req, "admin.doc", "deny", "missing uri");
      res.status(400).json({ error: "uri is required" });
      return;
    }

    const max = String(res.locals.maxClassification ?? "public");
    const result = getDoc(uri, max);
    if (!result) {
      auditToolCall(req, "admin.doc", "deny", "not found or unauthorized");
      res.status(404).json({ error: "document not found" });
      return;
    }

    auditToolCall(req, "admin.doc", "allow");
    res.json({ result });
  });

  router.post("/ingest-all", requireScope("docs:ingest"), async (req, res) => {
    auditToolCall(req, "admin.ingest_all", "allow", "triggered");
    const status = await runIngestAll();
    res.json({ status });
  });

  return router;
}
