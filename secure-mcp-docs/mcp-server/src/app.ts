import express from "express";
import helmet from "helmet";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Request, Response, NextFunction } from "express";
import { requireAuth } from "./middleware/auth.js";
import { requireMutualTls } from "./middleware/mtls.js";
import { perUserRateLimit } from "./middleware/rateLimit.js";
import { requireSessionBinding } from "./middleware/session.js";
import { createAdminRouter } from "./admin/routes.js";
import { assignRequestId } from "./security/audit.js";
import { logger } from "./security/logger.js";
import { createToolRouter } from "./tools/routes.js";

export function createApp() {
  const app = express();
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const publicDir = path.resolve(__dirname, "../public");
  const disableAdminAuth = (process.env.DISABLE_ADMIN_AUTH ?? "false") === "true";

  app.use(helmet());
  app.use(express.json({ limit: "64kb" }));
  app.use((req, res, next) => {
    const start = Date.now();
    res.on("finish", () => {
      logger.info({
        event: "http_request",
        method: req.method,
        path: req.path,
        status_code: res.statusCode,
        duration_ms: Date.now() - start,
        request_id: req.requestId,
      });
    });
    next();
  });

  app.use((req, _res, next) => {
    assignRequestId(req);
    next();
  });

  app.get("/healthz", (_req, res) => {
    res.json({ status: "ok" });
  });

  const admin = createAdminRouter();
  if (disableAdminAuth) {
    const insecureAdminIdentity = (req: Request, _res: Response, next: NextFunction) => {
      req.auth = {
        sub: "local-admin",
        role: "admin",
        sid: "local-admin-session",
        scope: "docs:search docs:get sources:list docs:ingest",
      } as Request["auth"];
      next();
    };
    app.use("/admin/api", insecureAdminIdentity, admin);
    app.use("/admin", express.static(path.join(publicDir, "admin")));
  }

  app.use(requireMutualTls);
  app.use(requireAuth);
  app.use(requireSessionBinding);
  app.use(perUserRateLimit);

  if (!disableAdminAuth) {
    app.use("/admin/api", admin);
    app.use("/admin", express.static(path.join(publicDir, "admin")));
  }

  const tools = createToolRouter();
  app.use("/tools", tools);

  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    logger.error({ event: "unhandled_error", error: err.message });
    res.status(500).json({ error: "internal server error" });
  });

  return app;
}
