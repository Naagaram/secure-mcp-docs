# secure-mcp-docs

Production-grade, security-first MCP Documentation Hub for cybersecurity and IT documentation.

## Repository Layout

- `ingestion-pipeline/` - Python secure ingestion, sanitization, chunking, embeddings, vector upsert.
- `mcp-server/` - Node.js TypeScript hardened MCP server and secure tools.
- `shared-security/` - Shared policy, schema, and security artifacts.
- `threat-model/` - Architecture and STRIDE threat model documents.
- `tests/` - Security and functional tests.
- `docs/` - Deployment guide and security checklist.

## Implemented MCP Tools

- `search_docs(query)`
- `get_doc(uri)`
- `list_sources()`

## Security Highlights

- OAuth 2.1-style JWT validation with short-lived token enforcement.
- Role-based access control and per-tool scope checks.
- mTLS enforcement with optional cert pinning.
- Session binding (`sid` claim + `x-session-id`) and optional nonce-based request replay protection.
- Prompt injection/data exfiltration content firewall at ingestion and retrieval.
- Structured logs and audit trail hooks for all tool calls.

## Data Flow

- Ingestion writes sanitized chunks + metadata + embeddings to `data/chunks.jsonl`.
- MCP server reads `CHUNK_STORE_PATH` (default `../data/chunks.jsonl`) on every search/get.
- If the file is missing, MCP server falls back to a small seeded baseline corpus.

## Sensitive Data Handling (Before GitHub Push)

- Treat `data/chunks.jsonl` as sensitive by default. It may contain internal/proprietary text if you ingest non-public sources.
- Do not commit secrets (`JWT_SECRET`, API keys, tokens, private keys, vault credentials).
- Keep `.env` and `.env.*` local only.
- Use only public-source URLs when preparing a public repository.
- Redact or remove any logs, test payloads, or notes that include internal URLs/user data.

Pre-push checklist:

```bash
git status --short
./shared-security/scripts/secret-scan.sh
git diff -- . ':!*.md'
```

If `git status` shows `data/chunks.jsonl` or any secrets, remove them before pushing.

## Quick Start

### 1) Setup

```bash
make setup
```

### 2) Ingest docs into the shared store

```bash
make ingest
```

Batch ingest curated public targets:

```bash
make ingest-all
```

You can override ingestion target values:

```bash
make ingest \
  INGEST_URL='https://developer.okta.com/docs/guides/set-up-oauth-api/main/' \
  INGEST_SOURCE='Okta' \
  INGEST_PRODUCT='OAuth API Access'
```

### 3) Run MCP HTTP server

```bash
make start PORT=8080
```

### 3.1) Open Admin UI

Open:

```text
http://127.0.0.1:8080/admin
```

Features:

- Search panel: test `search_docs` quickly.
- Ingestion panel: trigger `ingest-all` from the UI.
- Security & Health panel: inspect chunk store stats and ingestion status.

Note: Admin ingestion action requires a token with `docs:ingest` scope and `admin` role.

### 4) Run MCP stdio transport (for MCP clients)

```bash
make mcp-stdio
```

### 5) Run tests

```bash
make test
```
