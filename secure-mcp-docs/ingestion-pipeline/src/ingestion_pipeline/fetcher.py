from __future__ import annotations

import ipaddress
import socket
from urllib.parse import urlparse

import httpx

from ingestion_pipeline.config import IngestionConfig


class UnsafeUrlError(ValueError):
    pass


def _is_private_host(hostname: str) -> bool:
    try:
        addresses = socket.getaddrinfo(hostname, None)
    except socket.gaierror:
        return True

    for entry in addresses:
        addr = entry[4][0]
        ip = ipaddress.ip_address(addr)
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved:
            return True
    return False


def validate_url(url: str, allowlist: set[str]) -> None:
    parsed = urlparse(url)
    if parsed.scheme != "https":
        raise UnsafeUrlError("only https URLs are allowed")

    if not parsed.hostname:
        raise UnsafeUrlError("url missing hostname")

    hostname = parsed.hostname.lower()
    if not any(hostname == allowed or hostname.endswith(f".{allowed}") for allowed in allowlist):
        raise UnsafeUrlError(f"hostname {hostname} is not allowlisted")

    if _is_private_host(hostname):
        raise UnsafeUrlError("private or local addresses are blocked")


def fetch_document(url: str, allowlist: set[str], config: IngestionConfig) -> str:
    validate_url(url, allowlist)
    with httpx.Client(timeout=config.request_timeout_seconds, follow_redirects=False) as client:
        response = client.get(url, headers={"User-Agent": "secure-mcp-ingestion/1.0"})
        response.raise_for_status()
        content = response.text
        if len(content.encode("utf-8")) > config.max_document_bytes:
            raise ValueError("document exceeds max size")
        return content
