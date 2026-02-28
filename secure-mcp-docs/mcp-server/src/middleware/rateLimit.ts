import type { Request, Response, NextFunction } from "express";
import { config } from "../security/config.js";

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

export function perUserRateLimit(req: Request, res: Response, next: NextFunction): void {
  const user = req.auth?.sub ?? "anonymous";
  const tool = `${req.method}:${req.path}`;
  const key = `${user}:${tool}`;

  const now = Date.now();
  const current = buckets.get(key);
  if (!current || now > current.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + 60_000 });
    next();
    return;
  }

  if (current.count >= config.rateLimitPerMinute) {
    res.status(429).json({ error: "rate limit exceeded" });
    return;
  }

  current.count += 1;
  next();
}
