# FinBase AI Customer Support Assistant

A full-stack Retrieval-Augmented Generation (RAG) customer-support application built for the ARTH Python Full Stack Developer assignment. It indexes the **six provided FinBase policy PDFs**, retrieves relevant passages, answers with source references, and abstains when the retrieved evidence is weak.

## Features

- FastAPI backend with `/api/chat`, `/api/health`, `/api/stats`, and `/api/ingest`.
- React + Vite responsive support workspace.
- PyMuPDF PDF extraction with page-level metadata and paragraph-aware overlapping chunks.
- Sentence Transformers (`all-MiniLM-L6-v2`) embeddings and persistent ChromaDB cosine retrieval.
- Optional Gemini generation. With no API key, the app uses a transparent extractive evidence-summary mode rather than pretending an LLM answer was generated.
- Source cards show document, filename, page, section, document code, and retrieval relevance.
- Low-relevance abstention threshold, prompt-injection-resistant system framing, numeric-preservation instructions, and customer-support disclaimer.
- Retrieval evaluation starter script and API smoke tests.

## Project structure

```text
backend/
  app/                 FastAPI, ingestion, retrieval, evaluation
  data/                Six assignment PDFs
  storage/chroma/      Created locally when indexed
  requirements.txt
  .env.example
frontend/
  src/                 React UI and styles
  package.json
AIML_Engineering_Assignment.docx
```

## Run locally

### 1. Backend

Python 3.10 or 3.11 is recommended. From `backend/`:

```bash
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env  # Windows: copy .env.example .env
```

Optionally set `GEMINI_API_KEY` in `.env`. Without it, the app still works in extractive evidence-summary mode. Then build the vector index once:

```bash
python -m app.ingest_cli
uvicorn app.main:app --reload --port 8000
```

The first embedding-model run downloads `sentence-transformers/all-MiniLM-L6-v2` from Hugging Face and may take a few minutes. The Chroma index is persisted in `backend/storage/chroma/` and is not rebuilt for every query.

### 2. Frontend

In a second terminal, from `frontend/`:

```bash
npm install
npm run dev
```

Open the Vite URL (normally `http://localhost:5173`). The UI expects the API at `http://localhost:8000`. To point it elsewhere, create `frontend/.env` with:

```env
VITE_API_URL=https://your-api-host.example
```

Build production assets with `npm run build`.

## API

- `GET /api/health` — backend and indexed-chunk status.
- `GET /api/stats` — index count and model configuration.
- `POST /api/ingest` — `{"force": true}` rebuilds the index; `false` preserves an existing index.
- `POST /api/chat` — `{"question":"How long does a failed UPI payment take to reverse?","top_k":5,"history":[]}`.
- Interactive OpenAPI docs: `http://localhost:8000/docs`.

## RAG design decisions

1. **Extraction:** PyMuPDF extracts each PDF page independently. This retains page provenance and preserves most text-based tables as row text. The supplied PDFs contain policy clauses, repeated Q&A examples, and fee/rate matrices; always verify table extraction visually for high-impact numeric questions.
2. **Chunking:** paragraph-aware chunks target about 1,050 characters with 140-character overlap. Oversized paragraphs are split with overlap. Each chunk carries source file, document title/code, page, section label, and chunk index.
3. **Embedding:** `sentence-transformers/all-MiniLM-L6-v2` is a compact general-purpose semantic embedding model. Vectors are normalized and indexed in ChromaDB using cosine distance.
4. **Retrieval:** top-k semantic search (default 5). Similarity is calculated as `1 - cosine_distance`. `MIN_RELEVANCE` (default 0.22) controls abstention; tune it against a held-out query set rather than treating it as universal.
5. **Generation:** Gemini is optional and set to low temperature. The prompt restricts the answer to retrieved excerpts, treats excerpts as untrusted data, asks for inline source citations, and prohibits unsupported financial claims. If generation is unavailable, the backend returns a clearly labelled evidence summary made from retrieved excerpts.
6. **Citations:** each returned source has a document name, source filename, PDF page, section label, document code, and relevance score. The UI exposes the actual retrieved excerpt for verification.

## Evaluation

After ingestion, from `backend/` run:

```bash
python -m app.evaluate
```

This runs a small retrieval smoke-test set covering all six documents and writes `evaluation_results.json`. It reports expected-document Recall@5, document Precision@5, and MRR. These are **retrieval-only** metrics. The assignment also asks for answer correctness, groundedness, citation accuracy, completeness, and hallucination rate: evaluate those manually or with a reviewed answer key before submission. Do not present the starter results as a human-validated answer-quality evaluation.

Recommended next evaluation work:
- Expand to 20–30 held-out questions (including multi-hop and unanswerable questions).
- Label relevant chunks, not just the expected document.
- Report Precision@K, Recall@K, and MRR over the same relevance labels.
- Have a reviewer score correctness, groundedness, citation precision, completeness, and hallucination rate.
- Tune chunk size, overlap, top-k, and the relevance threshold against held-out data.

## Tests

From `backend/` after installing dependencies:

```bash
pytest -q
```

## Docker

Build/run the backend from `backend/`:

```bash
docker build -t finbase-api .
docker run --rm -p 8000:8000 -e GEMINI_API_KEY=your_key finbase-api
```

For deployment, persist `/app/storage` in a volume and configure the frontend `VITE_API_URL` to the deployed API. Deploy frontend and backend separately (for example, Vercel + Render/Fly.io) or serve the built frontend from a static host. Add authentication, rate limiting, HTTPS, secret management, and a restrictive CORS allowlist before production use.

## Important limitations / production hardening

- This is a complete local application scaffold, not a hosted deployment. No cloud account or API credentials were supplied, so no public URL is claimed.
- The embedding model is downloaded on first run; model weights are not bundled in this ZIP.
- Gemini is optional; without it, responses are evidence summaries, not free-form generated answers.
- PDF extraction may flatten complex tables. Validate critical financial values against the source PDF page before relying on an answer.
- CORS is permissive for local development. Restrict it to the deployed frontend origin before public release.
- Add authentication, user/session isolation, request throttling, monitoring, privacy controls, and a reviewed evaluation suite before handling real customer data.
- The provided sample policies are assignment data, not verified real-world financial advice. The app is for demonstration only.

## Five-minute walkthrough outline

1. Problem and six-document scope (30s).
2. Architecture: PDF → page-aware chunks → embeddings → Chroma → retrieval → grounded answer (60s).
3. Show one answer and expand its page citations (60s).
4. Demonstrate an unsupported question and abstention (30s).
5. Explain retrieval evaluation, threshold/chunk trade-offs, and limitations (60s).
6. Show setup/API docs and future production hardening (60s).
