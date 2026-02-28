from __future__ import annotations

from bs4 import BeautifulSoup


def sanitize_html_or_markdown(raw: str) -> str:
    soup = BeautifulSoup(raw, "lxml")

    for tag in soup(["script", "style", "iframe", "noscript"]):
        tag.decompose()

    for tag in soup.find_all(True):
        attrs = dict(tag.attrs)
        for attr in attrs:
            lowered = attr.lower()
            if lowered.startswith("on") or lowered in {"style", "srcset"}:
                tag.attrs.pop(attr, None)

    text = soup.get_text(separator=" ", strip=True)
    return " ".join(text.split())
