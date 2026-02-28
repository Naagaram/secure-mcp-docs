import type { Request, Response, NextFunction } from "express";
import { jwtVerify } from "jose";
import { config } from "../security/config.js";

const replayProofCache = new Map<string, number>();

function evictExpiredReplayEntries(now: number): void {
  for (const [proof, exp] of replayProofCache.entries()) {
    if (exp <= now) replayProofCache.delete(proof);
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const authz = req.header("authorization") ?? "";
  if (!authz.startsWith("Bearer ")) {
    res.status(401).json({ error: "missing bearer token" });
    return;
  }

  const token = authz.slice("Bearer ".length);
  try {
    const secret = new TextEncoder().encode(config.jwtSecret);
    const { payload } = await jwtVerify(token, secret, {
      issuer: config.jwtIssuer,
      audience: config.jwtAudience,
    });

    const sub = String(payload.sub ?? "");
    const role = String(payload.role ?? "");
    const sid = String(payload.sid ?? "");
    const jti = String(payload.jti ?? "");
    const iat = Number(payload.iat ?? 0);
    const exp = Number(payload.exp ?? 0);
    const now = Math.floor(Date.now() / 1000);

    if (!sub || !role || !sid || !jti || !iat || !exp) {
      throw new Error("required claims missing");
    }

    if (exp - iat > 900) {
      throw new Error("token TTL exceeds 15 minutes");
    }

    const replayNonce = req.header("x-request-nonce");
    if (replayNonce) {
      const replayProof = `${sid}:${jti}:${replayNonce}`;
      evictExpiredReplayEntries(now);
      if (replayProofCache.has(replayProof)) {
        res.status(401).json({ error: "request replay detected" });
        return;
      }
      replayProofCache.set(replayProof, exp);
    }

    req.auth = { ...payload, sub, role, sid } as Request["auth"];
    next();
  } catch {
    res.status(401).json({ error: "invalid token" });
  }
}
