export const config = {
  port: Number(process.env.PORT ?? 8080),
  jwtIssuer: process.env.JWT_ISSUER ?? "https://auth.example.com",
  jwtAudience: process.env.JWT_AUDIENCE ?? "secure-mcp-docs",
  jwtSecret: process.env.JWT_SECRET ?? "dev-insecure-change-me",
  requireMtls: (process.env.REQUIRE_MTLS ?? "true") === "true",
  pinnedClientFingerprint: process.env.PINNED_CLIENT_FINGERPRINT ?? "",
  rateLimitPerMinute: Number(process.env.RATE_LIMIT_PER_MINUTE ?? 60),
};
