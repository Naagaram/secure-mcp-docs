import { Router } from "express";
import { z } from "zod";
import { requireScope } from "../middleware/authorize.js";
import { auditToolCall } from "../security/audit.js";
import { getDoc, listSources, searchDocs } from "./store.js";

const searchSchema = z.object({ query: z.string().min(1).max(512) });
const getDocSchema = z.object({ uri: z.string().min(1).max(512) });

export function createToolRouter(): Router {
  const router = Router();

  router.post("/search_docs", requireScope("docs:search"), (req, res) => {
    const parsed = searchSchema.safeParse(req.body);
    if (!parsed.success) {
      auditToolCall(req, "search_docs", "deny", "invalid request body");
      res.status(400).json({ error: "invalid payload" });
      return;
    }

    const max = String(res.locals.maxClassification ?? "public");
    const results = searchDocs(parsed.data.query, max);
    auditToolCall(req, "search_docs", "allow", `result_count=${results.length}`);
    res.json({ results });
  });

  router.post("/get_doc", requireScope("docs:get"), (req, res) => {
    const parsed = getDocSchema.safeParse(req.body);
    if (!parsed.success) {
      auditToolCall(req, "get_doc", "deny", "invalid request body");
      res.status(400).json({ error: "invalid payload" });
      return;
    }

    const max = String(res.locals.maxClassification ?? "public");
    const result = getDoc(parsed.data.uri, max);
    if (!result) {
      auditToolCall(req, "get_doc", "deny", "not found or unauthorized");
      res.status(404).json({ error: "document not found" });
      return;
    }

    auditToolCall(req, "get_doc", "allow");
    res.json({ result });
  });

  router.get("/list_sources", requireScope("sources:list"), (req, res) => {
    const sources = listSources();
    auditToolCall(req, "list_sources", "allow", `source_count=${sources.length}`);
    res.json({ sources });
  });

  return router;
}
