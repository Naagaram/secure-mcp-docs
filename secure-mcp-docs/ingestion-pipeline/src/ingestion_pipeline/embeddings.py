from __future__ import annotations

import hashlib


class EmbeddingClient:
    """Deterministic placeholder embeddings for local/dev use.

    Replace with a vetted embedding provider in production.
    """

    def embed(self, text: str) -> list[float]:
        digest = hashlib.sha256(text.encode("utf-8")).digest()
        return [b / 255.0 for b in digest[:64]]
