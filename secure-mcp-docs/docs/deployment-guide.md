# Deployment Guide

## Security Baseline

- TLS 1.3 only.
- mTLS required between MCP clients and server.
- Access tokens TTL <= 15 minutes.
- Secrets from vault (never in source control).
- AES-256 at rest for vector/document stores.

## Environment Variables (MCP Server)

- `PORT`
- `JWT_ISSUER`
- `JWT_AUDIENCE`
- `JWT_SECRET` (use vault secret injection)
- `REQUIRE_MTLS=true`
- `PINNED_CLIENT_FINGERPRINT` (optional)
- `RATE_LIMIT_PER_MINUTE`

## Deployment Steps

1. Build immutable images for `ingestion-pipeline` and `mcp-server`.
2. Scan images and dependencies (SCA + CVE gate).
3. Provision certificates via enterprise PKI and enable auto-rotation.
4. Configure vault policy for runtime-only secret read access.
5. Deploy MCP server behind trusted ingress that forwards verified mTLS metadata.
6. Bind service accounts with least privilege to storage resources.
7. Enable centralized SIEM ingestion for structured logs.

## Runtime Hardening

- Run as non-root.
- Read-only root filesystem where possible.
- Drop Linux capabilities.
- Enforce egress policy allowlist to trusted doc domains only.
- Enable admission policy to block unsigned images.

## Data Governance

- Enforce metadata classification tag on every chunk.
- Apply retention policy by classification and source.
- Restrict internal/restricted content to approved roles.
- Use separate stores for public and internal corpora; never publish internal corpora to public repositories.
- Treat ingested chunk files (`chunks.jsonl`) as sensitive operational data, not source code.

## Incident Readiness

- Alert on repeated auth failures, replay detections, and rate-limit bursts.
- Maintain runbook for key/cert rotation and revocation.
- Exercise prompt-injection red-team scenarios quarterly.
