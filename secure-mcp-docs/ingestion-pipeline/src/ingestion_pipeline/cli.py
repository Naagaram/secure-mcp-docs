from __future__ import annotations

import argparse
from pathlib import Path

from ingestion_pipeline.config import IngestionConfig, load_source_allowlist
from ingestion_pipeline.embeddings import EmbeddingClient
from ingestion_pipeline.fetcher import fetch_document
from ingestion_pipeline.models import IngestedDocument
from ingestion_pipeline.pipeline import IngestionPipeline
from ingestion_pipeline.vector_store import JsonlVectorStore


def main() -> None:
    parser = argparse.ArgumentParser(description="Secure MCP ingestion pipeline")
    parser.add_argument("--url", required=True)
    parser.add_argument("--source", required=True)
    parser.add_argument("--product", required=True)
    parser.add_argument("--category", required=True)
    parser.add_argument("--trust-score", type=float, default=0.8)
    parser.add_argument("--classification", default="public")
    parser.add_argument(
        "--allowlist",
        default="../shared-security/policies/source-allowlist.txt",
        help="path to source allowlist",
    )
    parser.add_argument(
        "--store-path",
        default="../data/chunks.jsonl",
        help="path to persistent JSONL chunk store",
    )
    args = parser.parse_args()

    config = IngestionConfig()
    allowlist_path = Path(args.allowlist).resolve()
    allowlist = load_source_allowlist(allowlist_path)

    raw = fetch_document(args.url, allowlist, config)
    document = IngestedDocument(
        source=args.source,
        product=args.product,
        category=args.category,
        url=args.url,
        content=raw,
        trust_score=args.trust_score,
        classification=args.classification,
    )

    store_path = Path(args.store_path).resolve()
    pipeline = IngestionPipeline(
        config=config,
        embeddings=EmbeddingClient(),
        vector_store=JsonlVectorStore(path=store_path),
    )
    findings = pipeline.process_document(document)

    print({"status": "ok", "findings": findings, "store_path": str(store_path)})


if __name__ == "__main__":
    main()
