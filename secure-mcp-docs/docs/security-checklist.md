# Security Checklist

## Identity and Access

- [ ] OAuth issuer/audience validation enabled.
- [ ] Token TTL <= 15 minutes enforced.
- [ ] RBAC policy reviewed and approved.
- [ ] Per-tool scopes validated in middleware.
- [ ] Session binding (`sid`) and replay detection (`jti`) active.

## Transport Security

- [ ] TLS 1.3 enforced end-to-end.
- [ ] mTLS required and validated.
- [ ] Certificate pinning configured where required.
- [ ] Fail-closed startup and request handling verified.

## Data and Secrets

- [ ] AES-256 at-rest encryption enabled for all stores.
- [ ] Secrets sourced only from vault.
- [ ] No plaintext API keys in repository or logs.
- [ ] Data classification tags present on all chunks.
- [ ] `data/chunks.jsonl` excluded from git when it contains non-public content.
- [ ] Public vs internal source boundaries reviewed before publishing.
- [ ] Pre-push secret scan executed (`./shared-security/scripts/secret-scan.sh`).

## Ingestion and Retrieval Defense

- [ ] Source domain allowlist enforced.
- [ ] SSRF protections validated.
- [ ] Prompt injection firewall active at ingestion.
- [ ] Prompt injection firewall active at retrieval.
- [ ] Trust-score threshold configured.

## Monitoring and Audit

- [ ] Structured logs with request IDs enabled.
- [ ] Audit event emitted for every tool invocation.
- [ ] Security event hooks connected to SIEM.
- [ ] Alert thresholds for anomalies configured.

## SDLC and Supply Chain

- [ ] Dependency pinning and regular update process.
- [ ] SAST/SCA in CI pipeline.
- [ ] Image signing and verification enabled.
- [ ] Threat model reviewed in last quarter.
