import { randomUUID } from "node:crypto";
import type { Request } from "express";
import { logger } from "./logger.js";

export function assignRequestId(req: Request): string {
  const id = req.header("x-request-id") ?? randomUUID();
  req.requestId = id;
  return id;
}

export function auditToolCall(req: Request, tool: string, status: "allow" | "deny", detail?: string): void {
  logger.info({
    event: "tool_call",
    request_id: req.requestId,
    actor: req.auth?.sub,
    role: req.auth?.role,
    scope: req.auth?.scope,
    sid: req.auth?.sid,
    tool,
    status,
    detail,
    timestamp: new Date().toISOString(),
  });
}

export function securityEvent(event: string, req: Request, detail?: string): void {
  logger.warn({
    event,
    request_id: req.requestId,
    actor: req.auth?.sub,
    detail,
    timestamp: new Date().toISOString(),
  });
}
