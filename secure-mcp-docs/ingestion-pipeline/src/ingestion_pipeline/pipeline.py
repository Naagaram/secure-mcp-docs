from __future__ import annotations

from dataclasses import dataclass

from ingestion_pipeline.chunker import build_chunks
from ingestion_pipeline.config import IngestionConfig
from ingestion_pipeline.embeddings import EmbeddingClient
from ingestion_pipeline.firewall import run_content_firewall
from ingestion_pipeline.models import IngestedDocument
from ingestion_pipeline.sanitizer import sanitize_html_or_markdown
from ingestion_pipeline.vector_store import VectorStore


@dataclass
class IngestionPipeline:
    config: IngestionConfig
    embeddings: EmbeddingClient
    vector_store: VectorStore

    def process_document(self, doc: IngestedDocument) -> list[str]:
        findings: list[str] = []

        sanitized = sanitize_html_or_markdown(doc.content)
        firewall_result = run_content_firewall(sanitized)
        if firewall_result.flagged:
            findings.extend(firewall_result.findings)

        doc = doc.model_copy(update={"content": firewall_result.sanitized})
        if doc.trust_score < self.config.min_trust_score:
            raise PermissionError("document trust score below minimum threshold")

        chunks = build_chunks(doc, self.config.chunk_size, self.config.chunk_overlap)
        for chunk in chunks:
            chunk.embedding = self.embeddings.embed(chunk.content)

        self.vector_store.upsert(chunks)
        return findings
