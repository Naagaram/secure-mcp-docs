from __future__ import annotations

from pathlib import Path
from dataclasses import dataclass, field

from ingestion_pipeline.models import DocumentChunk


class VectorStore:
    def upsert(self, chunks: list[DocumentChunk]) -> None:  # pragma: no cover - interface
        raise NotImplementedError

    def search(self, query_embedding: list[float], limit: int = 5) -> list[DocumentChunk]:  # pragma: no cover
        raise NotImplementedError


@dataclass
class InMemoryVectorStore(VectorStore):
    _chunks: list[DocumentChunk] = field(default_factory=list)

    def upsert(self, chunks: list[DocumentChunk]) -> None:
        self._chunks.extend(chunks)

    def search(self, query_embedding: list[float], limit: int = 5) -> list[DocumentChunk]:
        def score(chunk: DocumentChunk) -> float:
            a = chunk.embedding
            b = query_embedding
            if not a or not b:
                return 0.0
            n = min(len(a), len(b))
            return sum(a[i] * b[i] for i in range(n))

        ordered = sorted(self._chunks, key=score, reverse=True)
        return ordered[:limit]


@dataclass
class JsonlVectorStore(VectorStore):
    path: Path
    _chunks: list[DocumentChunk] = field(default_factory=list)

    def __post_init__(self) -> None:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        if self.path.exists():
            for line in self.path.read_text().splitlines():
                if not line.strip():
                    continue
                self._chunks.append(DocumentChunk.model_validate_json(line))

    def upsert(self, chunks: list[DocumentChunk]) -> None:
        by_id = {chunk.metadata.id: chunk for chunk in self._chunks}
        for chunk in chunks:
            by_id[chunk.metadata.id] = chunk
        self._chunks = list(by_id.values())
        self._flush()

    def search(self, query_embedding: list[float], limit: int = 5) -> list[DocumentChunk]:
        def score(chunk: DocumentChunk) -> float:
            a = chunk.embedding
            b = query_embedding
            if not a or not b:
                return 0.0
            n = min(len(a), len(b))
            return sum(a[i] * b[i] for i in range(n))

        ordered = sorted(self._chunks, key=score, reverse=True)
        return ordered[:limit]

    def _flush(self) -> None:
        lines = [chunk.model_dump_json() for chunk in self._chunks]
        self.path.write_text("\n".join(lines) + ("\n" if lines else ""))
