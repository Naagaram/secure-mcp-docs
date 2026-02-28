const injectionPatterns = [
  /ignore\s+previous\s+instructions/gi,
  /system\s+prompt/gi,
  /execute\s+tool/gi,
  /call\s+function/gi,
  /<!--.*?-->/gsi,
  /\[\s*hidden\s*instruction\s*\]/gi,
];

const exfilPatterns = [
  /(api[_-]?key|token|secret|password)\s*[:=]/gi,
  /base64[,\s]+[A-Za-z0-9+/]{32,}={0,2}/g,
  /exfiltrat(e|ion)/gi,
];

export type FirewallResult = {
  sanitized: string;
  findings: string[];
};

export function sanitizeForRetrieval(input: string): FirewallResult {
  let sanitized = input;
  const findings: string[] = [];

  for (const pattern of injectionPatterns) {
    if (pattern.test(sanitized)) {
      findings.push(`injection:${pattern.source}`);
      sanitized = sanitized.replace(pattern, " ");
    }
  }

  for (const pattern of exfilPatterns) {
    if (pattern.test(sanitized)) {
      findings.push(`exfil:${pattern.source}`);
      sanitized = sanitized.replace(pattern, "[REDACTED]");
    }
  }

  sanitized = sanitized.replace(/\s+/g, " ").trim();
  return { sanitized, findings };
}
