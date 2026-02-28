from ingestion_pipeline.config import IngestionConfig
from ingestion_pipeline.embeddings import EmbeddingClient
from ingestion_pipeline.models import IngestedDocument
from ingestion_pipeline.pipeline import IngestionPipeline
from ingestion_pipeline.vector_store import JsonlVectorStore


def test_ingestion_pipeline_chunks_and_stores(tmp_path) -> None:
    store_path = tmp_path / "chunks.jsonl"
    store = JsonlVectorStore(path=store_path)
    pipeline = IngestionPipeline(
        config=IngestionConfig(chunk_size=64, chunk_overlap=8),
        embeddings=EmbeddingClient(),
        vector_store=store,
    )

    doc = IngestedDocument(
        source="AWS",
        product="IAM",
        category="identity",
        url="https://docs.aws.amazon.com/iam/",
        content="Use least privilege and rotate credentials frequently. " * 10,
        trust_score=0.95,
        classification="public",
    )

    findings = pipeline.process_document(doc)
    assert findings == []
    assert store_path.exists()

    results = store.search([0.5] * 32, limit=10)
    assert len(results) > 0
    assert results[0].metadata.source == "AWS"
