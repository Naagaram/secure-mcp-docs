import type { JWTPayload } from "jose";

declare global {
  namespace Express {
    interface Request {
      auth?: JWTPayload & { sub: string; role: string; sid: string; scope?: string };
      requestId?: string;
    }
  }
}

export {};
