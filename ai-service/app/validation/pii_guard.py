"""PII Sanitization Guard for LLM prompts (UU PDP Pasal 35-36, GDPR Art. 25, UNESCO AI in Education).

Automatically redacts personally identifiable information (emails, Indonesian phone numbers,
NIK/KTP numbers, labeled NISN, and labeled bank account numbers) from document text before
sending context to external LLM providers while preserving legitimate educational numbers.
"""

from __future__ import annotations

import re
from typing import Any

_EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
_ID_PHONE_RE = re.compile(r"(?<!\d)(?:\+?62|0)8\d{1,3}[\s.-]?\d{3,4}[\s.-]?\d{3,5}(?!\d)")
_ID_NIK_RE = re.compile(
    r"(?<!\d)(?:1[1-9]|21|3[1-6]|5[1-3]|6[1-5]|7[1-6]|8[12]|9[1-6])\d{14}(?!\d)"
)
_LABELED_NISN_RE = re.compile(r"(\bNISN\s*[:#-]?\s*)\d{8,12}\b", re.IGNORECASE)
_LABELED_BANK_RE = re.compile(
    r"(\b(?:no\.?\s*rek(?:ening)?|rekening)\s*[:#-]?\s*)\d[\d\s.-]{7,18}\d\b",
    re.IGNORECASE,
)


def sanitize_text_for_llm(text: str) -> tuple[str, dict[str, int]]:
    """Redact personal identifiers from text prior to external LLM processing."""
    if not text:
        return text, {}

    counts: dict[str, int] = {}

    def _sub(pattern: re.Pattern[str], repl: str, key: str, current: str) -> str:
        updated, n = pattern.subn(repl, current)
        if n > 0:
            counts[key] = counts.get(key, 0) + n
        return updated

    cleaned = text
    cleaned = _sub(_EMAIL_RE, "[EMAIL_DISENSOR]", "email", cleaned)
    cleaned = _sub(_ID_NIK_RE, "[NIK_DISENSOR]", "nik", cleaned)
    cleaned = _sub(_LABELED_NISN_RE, r"\1[NISN_DISENSOR]", "nisn", cleaned)
    cleaned = _sub(_LABELED_BANK_RE, r"\1[REKENING_DISENSOR]", "bank_account", cleaned)
    cleaned = _sub(_ID_PHONE_RE, "[TELEPON_DISENSOR]", "phone", cleaned)

    return cleaned, counts


def sanitize_chunks_for_llm(chunks: list[Any]) -> tuple[list[Any], dict[str, int]]:
    """Return copies of document chunks with PII redacted from their content."""
    sanitized: list[Any] = []
    totals: dict[str, int] = {}

    for chunk in chunks:
        cleaned_content, counts = sanitize_text_for_llm(chunk.content)
        for k, v in counts.items():
            totals[k] = totals.get(k, 0) + v
        if hasattr(chunk, "model_copy"):
            sanitized.append(chunk.model_copy(update={"content": cleaned_content}))
        else:
            sanitized.append(chunk)

    return sanitized, totals


def format_pii_warning(counts: dict[str, int]) -> str | None:
    """Format a human-readable Indonesian privacy audit notice when PII was redacted."""
    if not counts:
        return None
    labels = {
        "email": "alamat email",
        "phone": "nomor telepon",
        "nik": "NIK",
        "nisn": "NISN",
        "bank_account": "nomor rekening",
    }
    parts = [f"{v} {labels.get(k, k)}" for k, v in counts.items() if v > 0]
    if not parts:
        return None
    return (
        "PII Guard (UU PDP): "
        + ", ".join(parts)
        + " disensor otomatis sebelum dokumen dikirim ke mesin AI."
    )

