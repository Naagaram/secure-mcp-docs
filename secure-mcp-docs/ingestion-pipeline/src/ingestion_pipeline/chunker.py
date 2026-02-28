from __future__ import annotations

import hashlib
from datetime import UTC, datetime
from typing import Iterable

from ingestion_pipeline.models import ChunkMetadata, DocumentChunk, IngestedDocument


def chunk_text(text: str, size: int, overlap: int) -> Iterable[str]:
    if size <= overlap:
        raise ValueError("chunk size must be greater than overlap")

    start = 0
    while start < len(text):
        end = min(start + size, len(text))
        yield text[start:end]
        if end == len(text):
            break
        start = max(0, end - overlap)


def build_chunks(document: IngestedDocument, size: int, overlap: int) -> list[DocumentChunk]:
    output: list[DocumentChunk] = []
    now = datetime.now(UTC)
    for index, snippet in enumerate(chunk_text(document.content, size, overlap)):
        payload = snippet.encode("utf-8")
        content_hash = hashlib.sha256(payload).hexdigest()
        metadata = ChunkMetadata(
            id=f"{document.source}:{document.product}:{index}",
            source=document.source,
            product=document.product,
            category=document.category,
            url=document.url,
            last_updated=document.last_updated or now,
            trust_score=document.trust_score,
            classification=document.classification,
            content_hash=content_hash,
            tags=[document.category, document.product],
        )
        output.append(DocumentChunk(metadata=metadata, content=snippet))
    return output
