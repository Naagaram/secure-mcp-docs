SHELL := /bin/zsh

ROOT := $(CURDIR)
MCP_DIR := $(ROOT)/mcp-server
INGEST_DIR := $(ROOT)/ingestion-pipeline
VENV := $(INGEST_DIR)/.venv
PYTHON := python3
PORT ?= 8080
JWT_ISSUER ?= https://auth.example.com
JWT_AUDIENCE ?= secure-mcp-docs
JWT_SECRET ?= dev-insecure-change-me
RATE_LIMIT_PER_MINUTE ?= 60
REQUIRE_MTLS ?= true
SESSION_ID ?= session-123
CHUNK_STORE_PATH ?= ../data/chunks.jsonl
INGEST_URL ?= https://developer.okta.com/docs/guides/implement-oauth-for-okta-serviceapp/main/
INGEST_SOURCE ?= Okta
INGEST_PRODUCT ?= OAuth for Okta
INGEST_CATEGORY ?= identity
INGEST_TRUST_SCORE ?= 0.97
INGEST_CLASSIFICATION ?= public
INGEST_TARGETS_FILE ?= ../shared-security/policies/ingestion-targets.jsonl

.PHONY: help setup setup-mcp setup-ingestion build dev start mcp-stdio ingest ingest-all test test-mcp test-ingestion token token-admin smoke clean

help:
	@echo "Targets:"
	@echo "  make setup            - install MCP + ingestion dependencies"
	@echo "  make build            - build MCP server"
	@echo "  make dev              - run MCP server in dev mode"
	@echo "  make start            - run compiled MCP server"
	@echo "  make mcp-stdio        - run MCP stdio transport"
	@echo "  make ingest           - ingest one document into JSONL chunk store"
	@echo "  make ingest-all       - batch ingest curated documentation targets"
	@echo "  make test             - run MCP + ingestion tests"
	@echo "  make token            - print a short-lived test JWT"
	@echo "  make token-admin      - print admin JWT with docs:ingest scope"
	@echo "  make smoke            - call health + tools with a generated JWT"
	@echo "  make clean            - remove local build/venv artifacts"

setup: setup-mcp setup-ingestion

setup-mcp:
	cd $(MCP_DIR) && npm install

setup-ingestion:
	cd $(INGEST_DIR) && $(PYTHON) -m venv .venv
	cd $(INGEST_DIR) && source .venv/bin/activate && pip install -e '.[dev]'

build:
	cd $(MCP_DIR) && npm run build

dev:
	cd $(MCP_DIR) && \
	PORT=$(PORT) \
	CHUNK_STORE_PATH='$(CHUNK_STORE_PATH)' \
	JWT_ISSUER='$(JWT_ISSUER)' \
	JWT_AUDIENCE='$(JWT_AUDIENCE)' \
	JWT_SECRET='$(JWT_SECRET)' \
	RATE_LIMIT_PER_MINUTE=$(RATE_LIMIT_PER_MINUTE) \
	REQUIRE_MTLS=$(REQUIRE_MTLS) \
	npm run dev

start: build
	cd $(MCP_DIR) && \
	PORT=$(PORT) \
	CHUNK_STORE_PATH='$(CHUNK_STORE_PATH)' \
	JWT_ISSUER='$(JWT_ISSUER)' \
	JWT_AUDIENCE='$(JWT_AUDIENCE)' \
	JWT_SECRET='$(JWT_SECRET)' \
	RATE_LIMIT_PER_MINUTE=$(RATE_LIMIT_PER_MINUTE) \
	REQUIRE_MTLS=$(REQUIRE_MTLS) \
	npm start

mcp-stdio: build
	cd $(MCP_DIR) && \
	CHUNK_STORE_PATH='$(CHUNK_STORE_PATH)' \
	npm run mcp:stdio

ingest:
	cd $(INGEST_DIR) && source .venv/bin/activate && \
	python -m ingestion_pipeline.cli \
	  --url '$(INGEST_URL)' \
	  --source '$(INGEST_SOURCE)' \
	  --product '$(INGEST_PRODUCT)' \
	  --category '$(INGEST_CATEGORY)' \
	  --trust-score $(INGEST_TRUST_SCORE) \
	  --classification '$(INGEST_CLASSIFICATION)' \
	  --allowlist '../shared-security/policies/source-allowlist.txt' \
	  --store-path '$(CHUNK_STORE_PATH)'

ingest-all:
	cd $(INGEST_DIR) && source .venv/bin/activate && \
	python -m ingestion_pipeline.batch_cli \
	  --targets-file '$(INGEST_TARGETS_FILE)' \
	  --allowlist '../shared-security/policies/source-allowlist.txt' \
	  --store-path '$(CHUNK_STORE_PATH)'

test: test-mcp test-ingestion

test-mcp:
	cd $(MCP_DIR) && npm test

test-ingestion:
	cd $(INGEST_DIR) && source .venv/bin/activate && pytest $(ROOT)/tests -q

token:
	@cd $(MCP_DIR) && node --input-type=module -e '\
	import { SignJWT } from "jose"; \
	const now = Math.floor(Date.now() / 1000); \
	const secret = new TextEncoder().encode(process.env.JWT_SECRET ?? "$(JWT_SECRET)"); \
	const token = await new SignJWT({ \
	  role: "analyst", \
	  sid: "$(SESSION_ID)", \
	  scope: "docs:search docs:get sources:list" \
	}) \
	.setProtectedHeader({ alg: "HS256" }) \
	.setIssuer(process.env.JWT_ISSUER ?? "$(JWT_ISSUER)") \
	.setAudience(process.env.JWT_AUDIENCE ?? "$(JWT_AUDIENCE)") \
	.setSubject("local-user") \
	.setIssuedAt(now) \
	.setExpirationTime(now + 300) \
	.setJti(`jti-${now}-${Math.random()}`) \
	.sign(secret); \
	console.log(token);'

token-admin:
	@cd $(MCP_DIR) && node --input-type=module -e '\
	import { SignJWT } from "jose"; \
	const now = Math.floor(Date.now() / 1000); \
	const secret = new TextEncoder().encode(process.env.JWT_SECRET ?? "$(JWT_SECRET)"); \
	const token = await new SignJWT({ \
	  role: "admin", \
	  sid: "$(SESSION_ID)", \
	  scope: "docs:search docs:get sources:list docs:ingest" \
	}) \
	.setProtectedHeader({ alg: "HS256" }) \
	.setIssuer(process.env.JWT_ISSUER ?? "$(JWT_ISSUER)") \
	.setAudience(process.env.JWT_AUDIENCE ?? "$(JWT_AUDIENCE)") \
	.setSubject("local-admin") \
	.setIssuedAt(now) \
	.setExpirationTime(now + 300) \
	.setJti(`jti-${now}-${Math.random()}`) \
	.sign(secret); \
	console.log(token);'

smoke:
	@TOKEN=$$(cd $(MCP_DIR) && JWT_SECRET='$(JWT_SECRET)' JWT_ISSUER='$(JWT_ISSUER)' JWT_AUDIENCE='$(JWT_AUDIENCE)' SESSION_ID='$(SESSION_ID)' node --input-type=module -e '\
	import { SignJWT } from "jose"; \
	const now = Math.floor(Date.now() / 1000); \
	const secret = new TextEncoder().encode(process.env.JWT_SECRET); \
	const token = await new SignJWT({ role: "analyst", sid: process.env.SESSION_ID, scope: "docs:search docs:get sources:list" }) \
	  .setProtectedHeader({ alg: "HS256" }) \
	  .setIssuer(process.env.JWT_ISSUER) \
	  .setAudience(process.env.JWT_AUDIENCE) \
	  .setSubject("local-user") \
	  .setIssuedAt(now) \
	  .setExpirationTime(now + 300) \
	  .setJti(`jti-${now}-${Math.random()}`) \
	  .sign(secret); \
	console.log(token);'); \
	echo "[health]"; \
	curl -sS --fail http://127.0.0.1:$(PORT)/healthz; echo; \
	echo "[list_sources]"; \
	curl -sS --fail http://127.0.0.1:$(PORT)/tools/list_sources \
	  -H "x-client-cert-verified: true" \
	  -H "x-session-id: $(SESSION_ID)" \
	  -H "Authorization: Bearer $$TOKEN"; echo; \
	echo "[search_docs]"; \
	curl -sS --fail http://127.0.0.1:$(PORT)/tools/search_docs \
	  -X POST \
	  -H "content-type: application/json" \
	  -H "x-client-cert-verified: true" \
	  -H "x-session-id: $(SESSION_ID)" \
	  -H "Authorization: Bearer $$TOKEN" \
	  -d '{"query":"least privilege iam"}'; echo

clean:
	rm -rf $(INGEST_DIR)/.venv $(MCP_DIR)/dist $(MCP_DIR)/node_modules
