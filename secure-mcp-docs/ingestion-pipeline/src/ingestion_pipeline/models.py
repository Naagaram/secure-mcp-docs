from __future__ import annotations

from datetime import datetime, UTC
from pydantic import BaseModel, Field, HttpUrl, field_validator


class ChunkMetadata(BaseModel):
    id: str
    source: str
    product: str
    category: str
    url: HttpUrl
    last_updated: datetime
    trust_score: float = Field(ge=0.0, le=1.0)
    classification: str = Field(pattern=r"^(public|internal|confidential|restricted)$")
    content_hash: str = Field(pattern=r"^[a-f0-9]{64}$")
    tags: list[str] = Field(default_factory=list)


class DocumentChunk(BaseModel):
    metadata: ChunkMetadata
    content: str = Field(min_length=1)
    embedding: list[float] = Field(default_factory=list)


class IngestedDocument(BaseModel):
    source: str
    product: str
    category: str
    url: HttpUrl
    content: str
    trust_score: float = Field(ge=0.0, le=1.0)
    classification: str = "public"
    last_updated: datetime = Field(default_factory=lambda: datetime.now(UTC))

    @field_validator("content")
    @classmethod
    def validate_content(cls, value: str) -> str:
        trimmed = value.strip()
        if not trimmed:
            raise ValueError("content must not be empty")
        return trimmed
