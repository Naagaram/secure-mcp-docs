from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class IngestionConfig:
    request_timeout_seconds: float = 10.0
    max_document_bytes: int = 2_000_000
    min_trust_score: float = 0.4
    chunk_size: int = 900
    chunk_overlap: int = 120


def load_source_allowlist(path: Path) -> set[str]:
    lines = [line.strip() for line in path.read_text().splitlines()]
    return {line for line in lines if line and not line.startswith("#")}
