# Secure MCP Documentation Hub Architecture

## Overview
The system is split into two zero-trust planes:

1. **Ingestion Plane (Python)**
   - Pulls documentation from trusted allowlisted sources.
   - Sanitizes and normalizes content.
   - Runs a content firewall to strip prompt injections.
   - Chunks content, computes embeddings, stores vectors + metadata.

2. **Serving Plane (Node.js MCP Server)**
   - Exposes secure MCP tools (`search_docs`, `get_doc`, `list_sources`).
   - Enforces OAuth 2.1 JWT auth, RBAC, scope checks, and rate limits.
   - Applies retrieval-time content firewall.
   - Emits structured audit/security logs.

## Trust Boundaries

- **Boundary A: External Internet -> Ingestion Connectors**
  - Hostile-by-default input boundary.
- **Boundary B: Ingestion -> Storage**
  - Trusted service identity required; encrypted channels.
- **Boundary C: MCP Client -> MCP Server**
  - mTLS + OAuth 2.1 required.
- **Boundary D: MCP Server -> Vector/Document Store**
  - Service-to-service auth; least privilege.

## Text Architecture Diagram

```text
             [Trusted Doc Providers]
  AWS/Azure/GCP/Okta/Auth0/OWASP/NIST/CIS/K8s/TF/Docker/Kafka
                        |
                        | TLS 1.3 + allowlist
                        v
              +--------------------------+
              | Ingestion Connectors     |
              | (Python)                 |
              +--------------------------+
                        |
                        v
              +--------------------------+
              | Sanitizer + Normalizer   |
              +--------------------------+
                        |
                        v
              +--------------------------+
              | Content Firewall         |
              | (injection/exfil detect) |
              +--------------------------+
                        |
                        v
              +--------------------------+
              | Chunker + Metadata       |
              +--------------------------+
                        |
                        v
              +--------------------------+
              | Embedding Service        |
              +--------------------------+
                        |
                        v
      +---------------------------------------------+
      | Encrypted Vector Store + Document Store     |
      | AES-256 at rest + classification tags       |
      +---------------------------------------------+
                        ^
                        | authenticated service calls
                        |
      +---------------------------------------------+
      | Hardened MCP Server (Node.js/TypeScript)    |
      | OAuth2.1 + RBAC + per-tool scopes + mTLS    |
      | rate limit + audit logs + anomaly hooks     |
      +---------------------------------------------+
                        ^
                        | mTLS + OAuth2.1 JWT
                        |
                  [MCP Clients/Agents]
```

## Security Controls by Layer

- **Network**: TLS 1.3 minimum, mTLS, optional cert pinning, fail-closed startup.
- **Identity**: OAuth 2.1 access tokens (short-lived), RBAC roles, per-tool scopes.
- **Data**: AES-256 at rest, vault-managed secrets, metadata trust scoring/classification.
- **Application**: prompt injection firewall at ingestion and retrieval.
- **Operations**: structured logs, immutable audit events, security event stream.

## Key Design Decisions

- Fail closed on missing auth/mTLS metadata.
- Strict allowlist for document source domains.
- Retrieval returns only sanitized content chunks.
- All tool invocations require identity context and are auditable.
- Metadata drives trust-weighted search ranking and response filtering.
