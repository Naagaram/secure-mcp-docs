import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { sanitizeForRetrieval } from "../security/contentFirewall.js";

export type Chunk = {
  uri: string;
  content: string;
  source: string;
  product: string;
  category: string;
  last_updated: string;
  trust_score: number;
  classification: "public" | "internal" | "confidential" | "restricted";
  embedding?: number[];
};

type IngestedChunkRecord = {
  metadata: {
    id: string;
    source: string;
    product: string;
    category: string;
    url: string;
    last_updated: string;
    trust_score: number;
    classification: "public" | "internal" | "confidential" | "restricted";
  };
  content: string;
  embedding: number[];
};

const seedDocs: Chunk[] = [
  {
    uri: "aws://iam/roles",
    content: "Use IAM roles with least privilege. Rotate credentials and avoid long-lived keys.",
    source: "AWS",
    product: "IAM",
    category: "identity",
    last_updated: "2026-01-15T00:00:00Z",
    trust_score: 0.95,
    classification: "public",
  },
  {
    uri: "owasp://top10/a01",
    content: "Broken Access Control occurs when authorization checks are missing or bypassable.",
    source: "OWASP",
    product: "Top 10",
    category: "standard",
    last_updated: "2025-11-01T00:00:00Z",
    trust_score: 0.99,
    classification: "public",
  },
  {
    uri: "okta://oauth/service-app-setup",
    content:
      "For Okta admin API automation, use an OAuth 2.0 service app with client credentials and scoped access. Grant only required Okta API scopes such as okta.users.read and use bearer tokens for API calls.",
    source: "Okta",
    product: "OAuth Service App",
    category: "identity",
    last_updated: "2026-02-28T00:00:00Z",
    trust_score: 0.97,
    classification: "public",
  },
  {
    uri: "okta://management/api-auth",
    content:
      "Okta management APIs support scoped OAuth access tokens. Okta recommends scoped OAuth tokens over broad SSWS API tokens because OAuth scopes provide least-privilege control for admin operations.",
    source: "Okta",
    product: "Management API",
    category: "identity",
    last_updated: "2026-02-28T00:00:00Z",
    trust_score: 0.97,
    classification: "public",
  },
  {
    uri: "okta://oauth/private-key-jwt",
    content:
      "For Okta service apps requesting Okta scopes, use private_key_jwt client authentication with a registered JWK set. Generate key pairs in your internal key management process for production.",
    source: "Okta",
    product: "OAuth for Okta",
    category: "identity",
    last_updated: "2026-02-28T00:00:00Z",
    trust_score: 0.96,
    classification: "public",
  },
  {
    uri: "okta://mfa/overview",
    content:
      "Okta multi-factor authentication policies let administrators require extra verification factors such as Okta Verify push, WebAuthn security keys, SMS, or TOTP based on risk and sign-on context.",
    source: "Okta",
    product: "MFA",
    category: "identity",
    last_updated: "2026-02-28T00:00:00Z",
    trust_score: 0.97,
    classification: "public",
  },
  {
    uri: "auth0://mfa/overview",
    content:
      "Auth0 MFA can be enforced through adaptive policies and factors including push notifications, one-time passwords, and WebAuthn. Enforce MFA selectively for high-risk logins and privileged operations.",
    source: "Auth0",
    product: "MFA",
    category: "identity",
    last_updated: "2026-02-28T00:00:00Z",
    trust_score: 0.97,
    classification: "public",
  },
  {
    uri: "aws://iam/mfa",
    content:
      "AWS IAM supports multi-factor authentication for root and IAM users. MFA should be required for console sign-in and sensitive API actions to reduce account takeover risk.",
    source: "AWS",
    product: "IAM MFA",
    category: "identity",
    last_updated: "2026-02-28T00:00:00Z",
    trust_score: 0.98,
    classification: "public",
  },
  {
    uri: "nist://sp800-63b/mfa",
    content:
      "NIST SP 800-63B provides digital identity and authenticator guidance, including multi-factor authentication requirements and assurance considerations for secure authentication systems.",
    source: "NIST",
    product: "SP 800-63B",
    category: "standard",
    last_updated: "2026-02-28T00:00:00Z",
    trust_score: 0.99,
    classification: "public",
  },
];

const order = ["public", "internal", "confidential", "restricted"];
let cachedDocs: Chunk[] = seedDocs;
let cachedPath = "";
let cachedMtimeMs = -1;

function classificationAllowed(user: string, doc: string): boolean {
  return order.indexOf(user) >= order.indexOf(doc);
}

function tokenize(input: string): string[] {
  return input
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3);
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (!a.length || !b.length) return 0;
  const n = Math.min(a.length, b.length);
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < n; i += 1) {
    dot += a[i]! * b[i]!;
    normA += a[i]! * a[i]!;
    normB += b[i]! * b[i]!;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function embed(text: string): number[] {
  const digest = createHash("sha256").update(text).digest();
  return Array.from(digest).map((b) => b / 255);
}

function score(query: string, chunk: Chunk): { overlap: number; relevance: number } {
  const terms = tokenize(query);
  if (terms.length === 0) return { overlap: 0, relevance: 0 };

  const searchable = [chunk.content, chunk.source, chunk.product, chunk.category].join(" ").toLowerCase();
  const matched = terms.filter((t) => searchable.includes(t));
  const overlap = matched.length / terms.length;
  const semantic = chunk.embedding ? cosineSimilarity(embed(query), chunk.embedding) : 0;

  // Weighted confidence: lexical relevance dominates, embeddings help tie-break.
  const relevance = overlap * 0.7 + semantic * 0.2 + chunk.trust_score * 0.1;
  return { overlap, relevance };
}

function getStorePath(): string {
  const configured = process.env.CHUNK_STORE_PATH ?? "../data/chunks.jsonl";
  return path.resolve(process.cwd(), configured);
}

function loadIngestedDocs(storePath: string): Chunk[] {
  if (!fs.existsSync(storePath)) return [];
  const lines = fs
    .readFileSync(storePath, "utf8")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const loaded: Chunk[] = [];
  for (const line of lines) {
    try {
      const parsed = JSON.parse(line) as IngestedChunkRecord;
      const fw = sanitizeForRetrieval(parsed.content);
      loaded.push({
        uri: `chunk://${parsed.metadata.id}`,
        content: fw.sanitized,
        source: parsed.metadata.source,
        product: parsed.metadata.product,
        category: parsed.metadata.category,
        last_updated: parsed.metadata.last_updated,
        trust_score: parsed.metadata.trust_score,
        classification: parsed.metadata.classification,
        embedding: parsed.embedding ?? [],
      });
    } catch {
      // Skip malformed lines in local store.
    }
  }

  return loaded;
}

function ensureDocsLoaded(): Chunk[] {
  const storePath = getStorePath();
  const stats = fs.existsSync(storePath) ? fs.statSync(storePath) : null;
  const mtimeMs = stats?.mtimeMs ?? -1;

  if (cachedPath === storePath && cachedMtimeMs === mtimeMs) {
    return cachedDocs;
  }

  const ingested = loadIngestedDocs(storePath);
  cachedDocs = [...seedDocs, ...ingested];
  cachedPath = storePath;
  cachedMtimeMs = mtimeMs;
  return cachedDocs;
}

export function listSources(): string[] {
  const docs = ensureDocsLoaded();
  return Array.from(new Set(docs.map((d) => d.source))).sort();
}

export function searchDocs(query: string, maxClassification: string): Chunk[] {
  const terms = tokenize(query);
  if (terms.length === 0) return [];

  const docs = ensureDocsLoaded();
  return docs
    .filter((d) => classificationAllowed(maxClassification, d.classification))
    .map((d) => ({ doc: d, ...score(query, d) }))
    .filter((entry) => entry.overlap >= 0.2)
    .sort((a, b) => b.relevance - a.relevance)
    .map((entry) => entry.doc)
    .slice(0, 5);
}

export function getDoc(uri: string, maxClassification: string): Chunk | null {
  const docs = ensureDocsLoaded();
  const doc = docs.find((d) => d.uri === uri);
  if (!doc) return null;
  if (!classificationAllowed(maxClassification, doc.classification)) return null;
  const fw = sanitizeForRetrieval(doc.content);
  return { ...doc, content: fw.sanitized };
}
