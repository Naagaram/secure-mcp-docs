import fs from "node:fs";
import path from "node:path";

export type RolePolicy = {
  scopes: string[];
  max_classification: "public" | "internal" | "confidential" | "restricted";
};

type PolicyDocument = {
  roles: Record<string, RolePolicy>;
};

const policyPath = path.resolve(
  process.cwd(),
  "../shared-security/policies/rbac-policy.json",
);

export function loadPolicy(): PolicyDocument {
  const raw = fs.readFileSync(policyPath, "utf8");
  return JSON.parse(raw) as PolicyDocument;
}

const CLASS_ORDER = ["public", "internal", "confidential", "restricted"];

export function classificationAllowed(userMax: string, docClassification: string): boolean {
  const user = CLASS_ORDER.indexOf(userMax);
  const doc = CLASS_ORDER.indexOf(docClassification);
  return user >= 0 && doc >= 0 && user >= doc;
}
