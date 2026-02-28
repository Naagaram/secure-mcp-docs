import type { Request, Response, NextFunction } from "express";
import { classificationAllowed, loadPolicy } from "../security/policy.js";

const policy = loadPolicy();

export function requireScope(scope: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const role = req.auth?.role;
    if (!role || !policy.roles[role]) {
      res.status(403).json({ error: "role not allowed" });
      return;
    }

    const rolePolicy = policy.roles[role];
    if (!rolePolicy.scopes.includes(scope)) {
      res.status(403).json({ error: "scope denied" });
      return;
    }

    const tokenScopes = String(req.auth?.scope ?? "")
      .split(" ")
      .filter(Boolean);
    if (!tokenScopes.includes(scope)) {
      res.status(403).json({ error: "token missing required scope" });
      return;
    }

    res.locals.maxClassification = rolePolicy.max_classification;
    next();
  };
}

export function enforceClassification(docClassification: string, maxClassification: string): boolean {
  return classificationAllowed(maxClassification, docClassification);
}
