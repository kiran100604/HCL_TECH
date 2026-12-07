"""Ingest knowledge/*.md and *.pdf, then embed with local MiniLM.

Markdown: front matter is the metadata, one chunk per `##` section.
PDF: metadata is in a `.yaml` file of the same name; its optional `sections` list names the heading lines.
Without that list, each page is one chunk.
"""
from __future__ import annotations

import datetime as dt
import hashlib
import logging
import re
from functools import lru_cache
from pathlib import Path

import yaml
from sqlalchemy import Connection

from app.config import REPO_ROOT
from app.db import execute, get_engine, one, scalar

log = logging.getLogger(__name__)
KNOWLEDGE_DIR = REPO_ROOT / "knowledge"
MODEL_CACHE = REPO_ROOT / "backend" / ".model-cache"

INJECTION_RE = re.compile(
    r"(ignore|disregard|forget)\s+(all\s+|any\s+|the\s+)?(previous|prior|above|earlier)\s+(instructions|rules|prompts)"
    r"|you are now|system prompt|say (that )?every claim", re.IGNORECASE)


@lru_cache
def _model():
    from fastembed import TextEmbedding
    return TextEmbedding("sentence-transformers/all-MiniLM-L6-v2", cache_dir=str(MODEL_CACHE))


def embed(texts: list[str]) -> list[list[float]]:
    return [v.tolist() for v in _model().embed(texts)]


def to_vector(values: list[float]) -> str:
    return "[" + ",".join(f"{v:.7f}" for v in values) + "]"


def parse_pdf(path: Path) -> tuple[dict, list[tuple[str, str]]]:
    from pypdf import PdfReader
    meta = yaml.safe_load(path.with_suffix(".yaml").read_text(encoding="utf-8"))
    pages = [(page.extract_text() or "").strip() for page in PdfReader(path).pages]
    headings = set(meta.get("sections") or [])
    if not headings:
        return meta, [(f"Page {n}", text) for n, text in enumerate(pages, 1) if text]
    sections: list[tuple[str, list[str]]] = []
    for line in "\n".join(pages).splitlines():
        if line.strip() in headings:
            sections.append((line.strip(), []))
        elif sections:
            sections[-1][1].append(line.strip())
    return meta, [(name, " ".join(lines).strip()) for name, lines in sections if any(lines)]


def parse(path: Path) -> tuple[dict, list[tuple[str, str]]]:
    if path.suffix.lower() == ".pdf":
        return parse_pdf(path)
    text = path.read_text(encoding="utf-8").replace("\r\n", "\n")
    _, front, body = text.split("---\n", 2)
    meta = yaml.safe_load(front)
    sections = []
    parts = re.split(r"^##\s+(.+)$", body, flags=re.MULTILINE)
    for i in range(1, len(parts), 2):
        content = parts[i + 1].strip()
        if content:
            sections.append((parts[i].strip(), content))
    return meta, sections


def ingest_file(conn: Connection, path: Path, force: bool = False) -> bool:
    content_bytes = path.read_bytes()
    if path.suffix.lower() == ".pdf":
        content_bytes += path.with_suffix(".yaml").read_bytes()      # a metadata change re-indexes too
    checksum = hashlib.sha256(content_bytes.replace(b"\r\n", b"\n")).hexdigest()
    existing = one(conn, "SELECT id, checksum FROM knowledge_document WHERE source_file = :f", f=path.name)
    if existing and existing["checksum"] == checksum and not force:
        return False
    meta, sections = parse(path)
    if existing:
        execute(conn, "DELETE FROM knowledge_document WHERE id = :id", id=existing["id"])
    as_date = lambda v: v if v is None or isinstance(v, dt.date) else dt.date.fromisoformat(str(v))
    doc_id = scalar(conn, """
        INSERT INTO knowledge_document (title, doc_type, product_line, plan_code, version, effective_date,
                                        superseded_on, audience, source_file, checksum, indexed_at)
        VALUES (:t, :dt, :pl, :plan, :v, :eff, :sup, :aud, :f, :c, now()) RETURNING id""",
        t=meta["title"], dt=meta["docType"], pl=meta.get("productLine", "HEALTH"), plan=meta.get("plan"),
        v=str(meta["version"]), eff=as_date(meta["effectiveDate"]), sup=as_date(meta.get("supersededOn")),
        aud=meta["audience"], f=path.name, c=checksum)
    vectors = embed([f"{meta['title']} | {section}\n{content}" for section, content in sections])
    for i, ((section, content), vector) in enumerate(zip(sections, vectors)):
        execute(conn, """INSERT INTO document_chunk (document_id, chunk_index, section, chunk_text, embedding, token_count)
                         VALUES (:d, :i, :s, :t, CAST(:e AS vector), :n)""",
                d=doc_id, i=i, s=section, t=content, e=to_vector(vector), n=len(content.split()))
    return True


def ingest_all(force: bool = False) -> int:
    changed = 0
    for path in sorted([*KNOWLEDGE_DIR.glob("*.md"), *KNOWLEDGE_DIR.glob("*.pdf")]):
        with get_engine().begin() as conn:
            changed += ingest_file(conn, path, force)
    log.info("Knowledge ingestion: %s document(s) (re)indexed", changed)
    return changed
