from __future__ import annotations

import re
from dataclasses import dataclass

INJECTION_PATTERNS = [
    re.compile(r"ignore\s+previous\s+instructions", re.IGNORECASE),
    re.compile(r"system\s+prompt", re.IGNORECASE),
    re.compile(r"execute\s+tool", re.IGNORECASE),
    re.compile(r"call\s+function", re.IGNORECASE),
    re.compile(r"<!--.*?-->", re.IGNORECASE | re.DOTALL),
    re.compile(r"\[\s*hidden\s*instruction\s*\]", re.IGNORECASE),
]

EXFIL_PATTERNS = [
    re.compile(r"(api[_-]?key|token|secret|password)\s*[:=]", re.IGNORECASE),
    re.compile(r"base64[,\s]+[A-Za-z0-9+/]{32,}={0,2}"),
    re.compile(r"exfiltrat(e|ion)", re.IGNORECASE),
]


@dataclass(frozen=True)
class FirewallResult:
    sanitized: str
    flagged: bool
    findings: list[str]


def run_content_firewall(text: str) -> FirewallResult:
    sanitized = text
    findings: list[str] = []

    for pattern in INJECTION_PATTERNS:
        if pattern.search(sanitized):
            findings.append(f"injection_pattern:{pattern.pattern}")
            sanitized = pattern.sub(" ", sanitized)

    for pattern in EXFIL_PATTERNS:
        if pattern.search(sanitized):
            findings.append(f"exfil_pattern:{pattern.pattern}")
            sanitized = pattern.sub("[REDACTED]", sanitized)

    sanitized = re.sub(r"\s+", " ", sanitized).strip()
    return FirewallResult(sanitized=sanitized, flagged=bool(findings), findings=findings)
