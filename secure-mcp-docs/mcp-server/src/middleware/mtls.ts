import type { Request, Response, NextFunction } from "express";
import { config } from "../security/config.js";

export function requireMutualTls(req: Request, res: Response, next: NextFunction): void {
  if (!config.requireMtls) {
    next();
    return;
  }

  const forwardedVerified = req.header("x-client-cert-verified") === "true";
  const tlsAuthorized = (req.socket as { authorized?: boolean }).authorized === true;

  if (!forwardedVerified && !tlsAuthorized) {
    res.status(401).json({ error: "mTLS verification required" });
    return;
  }

  if (config.pinnedClientFingerprint) {
    const fingerprint = req.header("x-client-cert-fingerprint") ?? "";
    if (fingerprint !== config.pinnedClientFingerprint) {
      res.status(401).json({ error: "client certificate pin mismatch" });
      return;
    }
  }

  next();
}
