import express from "express";
import helmet from "helmet";
import { requireAuth } from "./middleware/auth.js";
import { requireMutualTls } from "./middleware/mtls.js";
import { perUserRateLimit } from "./middleware/rateLimit.js";
import { requireSessionBinding } from "./middleware/session.js";
import { assignRequestId } from "./security/audit.js";
import { logger } from "./security/logger.js";
import { createToolRouter } from "./tools/routes.js";

export function createApp() {
  const app = express();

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

  app.use(requireMutualTls);
  app.use(requireAuth);
  app.use(requireSessionBinding);
  app.use(perUserRateLimit);

  const tools = createToolRouter();
  app.use("/tools", tools);

  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    logger.error({ event: "unhandled_error", error: err.message });
    res.status(500).json({ error: "internal server error" });
  });

  return app;
}
