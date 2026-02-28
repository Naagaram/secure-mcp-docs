from __future__ import annotations

import argparse
import json
from pathlib import Path

from ingestion_pipeline.config import IngestionConfig, load_source_allowlist
from ingestion_pipeline.embeddings import EmbeddingClient
from ingestion_pipeline.fetcher import fetch_document
from ingestion_pipeline.models import IngestedDocument
from ingestion_pipeline.pipeline import IngestionPipeline
from ingestion_pipeline.vector_store import JsonlVectorStore


def iter_targets(path: Path) -> list[dict[str, str | float]]:
    targets: list[dict[str, str | float]] = []
    for line in path.read_text().splitlines():
        row = line.strip()
        if not row or row.startswith("#"):
            continue
        targets.append(json.loads(row))
    return targets


def main() -> None:
    parser = argparse.ArgumentParser(description="Batch ingest trusted documentation targets")
    parser.add_argument(
        "--targets-file",
        default="../shared-security/policies/ingestion-targets.jsonl",
        help="path to newline-delimited JSON targets file",
    )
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
    allowlist = load_source_allowlist(Path(args.allowlist).resolve())
    store_path = Path(args.store_path).resolve()
    targets = iter_targets(Path(args.targets_file).resolve())

    pipeline = IngestionPipeline(
        config=config,
        embeddings=EmbeddingClient(),
        vector_store=JsonlVectorStore(path=store_path),
    )

    results: list[dict[str, str | int | list[str]]] = []
    for target in targets:
        url = str(target["url"])
        source = str(target["source"])
        product = str(target["product"])
        category = str(target["category"])
        trust_score = float(target.get("trust_score", 0.9))
        classification = str(target.get("classification", "public"))

        try:
            raw = fetch_document(url, allowlist, config)
            document = IngestedDocument(
                source=source,
                product=product,
                category=category,
                url=url,
                content=raw,
                trust_score=trust_score,
                classification=classification,
            )
            findings = pipeline.process_document(document)
            results.append({"url": url, "status": "ok", "findings": findings})
        except Exception as exc:  # noqa: BLE001
            results.append({"url": url, "status": "error", "error": str(exc)})

    ok_count = len([r for r in results if r["status"] == "ok"])
    err_count = len(results) - ok_count
    print({"status": "done", "ok": ok_count, "error": err_count, "store_path": str(store_path), "results": results})


if __name__ == "__main__":
    main()
