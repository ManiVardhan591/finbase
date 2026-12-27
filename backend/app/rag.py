"""Lightweight PDF ingestion and Gemini-powered RAG retrieval."""

import re
import hashlib
import math
import time
import requests
import fitz

from typing import List, Dict, Any
from .config import DATA_DIR, EMBEDDING_MODEL, GEMINI_API_KEY, TOP_K

API_URL = (
    f"https://generativelanguage.googleapis.com/v1beta/"
    f"models/{EMBEDDING_MODEL}:batchEmbedContents"
)

_records = []
_indexed = False


class MemoryIndex:
    """Small compatibility object used by the existing API endpoints."""

    def count(self):
        return len(_records)


_collection = MemoryIndex()


def resources():
    return _collection, None


def clean_text(text: str) -> str:
    text = text.replace("\u0000", " ").replace("\u00a0", " ")
    text = re.sub(r"(?<=\w)-\n(?=\w)", "", text)
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def split_chunks(text: str, size: int = 1050, overlap: int = 140) -> List[str]:
    paras = [p.strip() for p in re.split(r"\n\s*\n", text) if p.strip()]
    chunks = []
    current = ""

    for para in paras:
        if len(para) > size:
            if current:
                chunks.append(current)
                current = ""

            start = 0
            while start < len(para):
                piece = para[start:start + size]
                if piece.strip():
                    chunks.append(piece.strip())
                start += size - overlap
            continue

        candidate = (current + "\n\n" + para).strip() if current else para

        if len(candidate) <= size:
            current = candidate
        else:
            if current:
                chunks.append(current)
            tail = current[-overlap:] if current else ""
            current = (tail + "\n" + para).strip()

    if current:
        chunks.append(current)

    return [c for c in chunks if len(c) > 35]


def embed_texts(texts, task_type):
    """Generate embeddings through Google's hosted API with rate-limit retries."""

    if not GEMINI_API_KEY:
        raise RuntimeError("GEMINI_API_KEY is missing.")

    payload = {
        "requests": [
            {
                "model": f"models/{EMBEDDING_MODEL}",
                "content": {"parts": [{"text": text}]},
                "taskType": task_type,
                "outputDimensionality": 768,
            }
            for text in texts
        ]
    }

    for attempt in range(6):
        response = requests.post(
            API_URL,
            params={"key": GEMINI_API_KEY},
            json=payload,
            timeout=60,
        )

        if response.ok:
            data = response.json()
            embeddings = data.get("embeddings", [])

            if len(embeddings) != len(texts):
                raise RuntimeError("Gemini returned an unexpected number of embeddings.")

            return [item["values"] for item in embeddings]

        if response.status_code == 429:
            match = re.search(r"retry in ([0-9.]+)s", response.text, re.I)
            wait_seconds = float(match.group(1)) + 2 if match else 45
            wait_seconds = min(wait_seconds, 90)

            if attempt == 5:
                break

            print(f"Gemini rate limit reached. Retrying in {wait_seconds:.0f} seconds.")
            time.sleep(wait_seconds)
            continue

        raise RuntimeError(
            f"Gemini embedding API error ({response.status_code}): "
            f"{response.text[:1000]}"
        )

    raise RuntimeError(
        "Gemini embedding quota is still exhausted after retries. "
        "Wait before trying again or check your Google AI Studio quota."
    )


def cosine_similarity(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(y * y for y in b))

    if not norm_a or not norm_b:
        return 0.0

    return dot / (norm_a * norm_b)


def ingest(force: bool = False) -> Dict[str, Any]:
    global _records, _indexed

    if _indexed and not force:
        return {
            "status": "already_indexed",
            "chunks": len(_records),
            "message": "Use force=true to rebuild the index.",
        }

    pdfs = sorted(DATA_DIR.glob("*.pdf"))

    if not pdfs:
        raise RuntimeError(f"No PDFs found in {DATA_DIR}")

    documents = []

    for pdf in pdfs:
        with fitz.open(pdf) as doc:
            first_page = clean_text(doc[0].get_text()) if len(doc) else pdf.stem
            title = first_page.split("\n")[0] if first_page else pdf.stem

            code_match = re.search(
                r"Document Code:\s*([^\n]+)", first_page, re.I
            )
            doc_code = code_match.group(1).strip() if code_match else pdf.stem

            for page_no, page in enumerate(doc, start=1):
                page_text = clean_text(page.get_text(sort=True))

                if not page_text:
                    continue

                sections = re.findall(
                    r"(?:Section\s+\d+[^\n]*|Section\s+[A-Z0-9-]+[^\n]*)",
                    page_text,
                    re.I,
                )
                section = sections[0][:180] if sections else "General / continuation"

                for idx, chunk in enumerate(split_chunks(page_text)):
                    stable = hashlib.sha1(
                        f"{pdf.name}:{page_no}:{idx}:{chunk}".encode()
                    ).hexdigest()[:20]

                    documents.append({
                        "id": stable,
                        "text": chunk,
                        "metadata": {
                            "source": pdf.name,
                            "title": title[:220],
                            "document_code": doc_code[:100],
                            "page": page_no,
                            "section": section,
                            "chunk_index": idx,
                        },
                    })

    if not documents:
        raise RuntimeError("No readable text was found in the PDF documents.")

    new_records = []

    # Keep batches small to avoid oversized embedding requests.
    batch_size = 8

    for start in range(0, len(documents), batch_size):
        if start > 0:
            time.sleep(5)
        batch = documents[start:start + batch_size]
        vectors = embed_texts(
            [item["text"] for item in batch],
            "RETRIEVAL_DOCUMENT",
        )

        for item, vector in zip(batch, vectors):
            item["embedding"] = vector
            new_records.append(item)

    _records = new_records
    _indexed = True

    return {
        "status": "indexed",
        "documents": len(pdfs),
        "chunks": len(_records),
        "files": [p.name for p in pdfs],
    }


def retrieve(query: str, top_k: int = TOP_K):
    if not _indexed or not _records:
        ingest()

    query_vector = embed_texts([query], "RETRIEVAL_QUERY")[0]

    scored = []

    for item in _records:
        similarity = cosine_similarity(query_vector, item["embedding"])
        relevance = max(0.0, min(1.0, similarity))

        scored.append({
            "text": item["text"],
            "metadata": item["metadata"],
            "relevance": round(relevance, 4),
        })

    scored.sort(key=lambda item: item["relevance"], reverse=True)

    return scored[:max(1, top_k)]
