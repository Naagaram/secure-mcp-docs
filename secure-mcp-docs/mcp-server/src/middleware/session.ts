import type { Request, Response, NextFunction } from "express";

export function requireSessionBinding(req: Request, res: Response, next: NextFunction): void {
  const tokenSid = req.auth?.sid;
  const headerSid = req.header("x-session-id");

  if (!tokenSid || !headerSid || headerSid !== tokenSid) {
    res.status(401).json({ error: "session verification failed" });
    return;
  }

  next();
}
