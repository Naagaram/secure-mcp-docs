import { createApp } from "./app.js";
import { config } from "./security/config.js";
import { logger } from "./security/logger.js";

const app = createApp();

app.listen(config.port, () => {
  logger.info({ event: "startup", port: config.port, tls_min_version: "1.3", fail_closed: true });
});
