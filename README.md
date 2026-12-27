# FinBase AI Customer Support Assistant

An AI-powered financial customer-support application built for the **ARTH Python Full Stack Developer Assignment**.

FinBase Assistant uses Retrieval-Augmented Generation (RAG) to answer customer questions using six supplied FinBase policy PDFs. It retrieves relevant policy passages, presents supporting document references, and avoids making unsupported financial claims.

---

## Table of Contents

- [Project Overview](#project-overview)
- [Problem Statement](#problem-statement)
- [Features](#features)
- [Technology Stack](#technology-stack)
- [Knowledge Base](#knowledge-base)
- [System Architecture](#system-architecture)
- [RAG Pipeline](#rag-pipeline)
- [Project Structure](#project-structure)
- [Installation and Setup](#installation-and-setup)
- [Environment Variables](#environment-variables)
- [Running the Application](#running-the-application)
- [API Documentation](#api-documentation)
- [Evaluation](#evaluation)
- [Limitations](#limitations)
- [Future Improvements](#future-improvements)
- [Security Notes](#security-notes)
- [Demo Video](#demo-video)

---

## Project Overview

FinBase AI Customer Support Assistant is a full-stack application that helps customers find information about financial products and banking policies.

Instead of relying only on a language model's pretrained knowledge, the application retrieves relevant passages from the supplied FinBase PDF documents before preparing a response.

The application supports two answer modes:

1. **Gemini mode:** When a Gemini API key is configured, the application generates a customer-friendly answer using retrieved policy passages.
2. **Extractive mode:** When Gemini is unavailable or not configured, the application returns a direct evidence summary from the retrieved passages.

If the retrieved information does not meet the configured relevance threshold, the application abstains rather than inventing an answer.

## Problem Statement

Financial customer-support questions often involve specific interest rates, fees, eligibility criteria, transaction timelines, compliance requirements, and policy conditions.

A general-purpose chatbot may produce inaccurate or outdated information.

This project addresses that problem by implementing a document-grounded RAG workflow that:

- Processes the supplied financial policy documents.
- Retrieves relevant information for customer questions.
- Produces responses based on retrieved evidence.
- Displays source document and page references.
- Handles questions that cannot be answered reliably from the knowledge base.

## Features

### Backend

- FastAPI REST API.
- PDF extraction using PyMuPDF.
- Page-level document metadata.
- Paragraph-aware overlapping text chunking.
- Sentence Transformers embeddings.
- Persistent ChromaDB vector storage.
- Cosine-similarity retrieval.
- Configurable top-k retrieval.
- Relevance-based abstention.
- Optional Gemini response generation.
- Extractive evidence-summary fallback.
- Source references with document, page, section, and relevance information.

### Frontend

- React and Vite application.
- FinBase customer-support interface.
- Multiple conversations.
- Chat history and conversation switching.
- Conversation renaming and deletion.
- Browser-based conversation persistence.
- Expandable knowledge-base section.
- Suggested follow-up questions.
- Source-reference display.
- Responsive layout.
- Loading and error states.

### Reliability

- Financial information is grounded in retrieved policy passages.
- Retrieved excerpts are treated as reference data, not instructions.
- Numeric values and policy conditions are intended to be preserved.
- Unsupported questions can trigger an abstention response.
- Responses include an informational-support disclaimer.

## Technology Stack

| Component | Technology |
|---|---|
| Backend language | Python |
| Backend framework | FastAPI |
| Frontend | React |
| Frontend tooling | Vite |
| PDF extraction | PyMuPDF |
| Embedding model | sentence-transformers/all-MiniLM-L6-v2 |
| Vector database | ChromaDB |
| Similarity metric | Cosine similarity |
| Optional LLM | Google Gemini API |
| HTTP requests | Requests |
| Configuration | python-dotenv |
| API validation | Pydantic |

## Knowledge Base

The application processes six supplied FinBase PDF documents.

| File | Knowledge-base category |
|---|---|
| sample_1.pdf | Fixed Deposits and Wealth Products |
| sample_2.pdf | Payments, UPI and Refund Settlement |
| sample_3.pdf | Credit Cards |
| sample_4.pdf | Savings Accounts and Banking Operations |
| sample_5.pdf | Personal Loans |
| sample_6.pdf | KYC, Compliance and Security |

The current local ingestion run indexed:

- **PDF documents:** 6
- **Text chunks:** 799

These figures describe the current indexed dataset. The number of chunks may change if the source PDFs or chunking configuration change.

## System Architecture

```mermaid
flowchart TD
    A[Six FinBase PDF Documents] --> B[PyMuPDF Extraction]
    B --> C[Text Cleaning and Preprocessing]
    C --> D[Paragraph-Aware Chunking]
    D --> E[Sentence Transformers Embeddings]
    E --> F[(ChromaDB Vector Store)]

    G[Customer Question] --> H[FastAPI Chat Endpoint]
    H --> I[Question Embedding]
    I --> J[Semantic Retrieval]
    F --> J

    J --> K{Relevance Threshold}
    K -->|Sufficient Evidence| L[Retrieved Policy Passages]
    K -->|Insufficient Evidence| M[Abstention Response]

    L --> N{Gemini API Configured?}
    N -->|Yes| O[Gemini Grounded Generation]
    N -->|No| P[Extractive Evidence Summary]

    O --> Q[Answer and Source References]
    P --> Q
    M --> R[Customer Response]

    Q --> S[React Frontend]
    R --> S
```

## RAG Pipeline

### 1. Document ingestion

The ingestion pipeline reads PDF documents from:

```text
backend/data/
```

PyMuPDF extracts text from individual pages.

### 2. Text preprocessing

The extracted text is cleaned to remove null characters, normalize whitespace, and repair certain line-break hyphenation patterns.

### 3. Chunking

The application uses paragraph-aware chunking.

Current defaults:

| Setting | Value |
|---|---:|
| Target chunk size | 1,050 characters |
| Chunk overlap | 140 characters |
| Retrieval top-k | 5 |

Oversized paragraphs are split into smaller overlapping sections.

Each chunk stores metadata including:

- Source PDF filename.
- Document title.
- Document code.
- PDF page number.
- Section label.
- Chunk index.

### 4. Embedding generation

The application uses:

`sentence-transformers/all-MiniLM-L6-v2`

Text chunks are converted into normalized vector embeddings.

### 5. Vector storage

ChromaDB stores the document embeddings and associated metadata.

The configured default storage location is:

```text
backend/storage/chroma/
```

The database uses cosine distance for semantic retrieval.

### 6. Retrieval

When a customer asks a question:

1. The question is converted into an embedding.
2. ChromaDB retrieves the most relevant document chunks.
3. The configured top-k results are evaluated.
4. Relevance scores are calculated from cosine distance.

The default minimum relevance threshold is `0.22`.

### 7. Answer generation

If sufficient evidence is retrieved:

- Gemini can generate an answer when configured.
- Otherwise, the application returns an extractive evidence summary.

The application includes the retrieved source references in the API response.

If the best retrieved result falls below the relevance threshold, the application returns an abstention response.

## Project Structure

```text
arth-fintech-assistant/
│
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py
│   │   ├── config.py
│   │   ├── rag.py
│   │   ├── ingest_cli.py
│   │   └── evaluate.py
│   │
│   ├── data/
│   │   ├── sample_1.pdf
│   │   ├── sample_2.pdf
│   │   ├── sample_3.pdf
│   │   ├── sample_4.pdf
│   │   ├── sample_5.pdf
│   │   └── sample_6.pdf
│   │
│   ├── storage/
│   │   └── chroma/
│   │
│   ├── requirements.txt
│   ├── Dockerfile
│   └── .env
│
├── frontend/
│   ├── src/
│   │   ├── main.jsx
│   │   └── style.css
│   ├── package.json
│   └── index.html
│
├── evaluation/
├── .venv/
├── .gitignore
├── docker-compose.yml
└── README.md
```

Generated files and local environment directories may not be included in version control.

## Installation and Setup

### Prerequisites

Install the following:

- Python 3.12 for the current local development environment.
- Node.js and npm.
- Git.
- VS Code or another code editor.

Verify the installations:

```powershell
python --version
node --version
npm --version
git --version
```

### 1. Clone the repository

```powershell
git clone YOUR_GITHUB_REPOSITORY_URL
cd arth-fintech-assistant
```

### 2. Create and activate the Python environment

From the project root:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

If PowerShell blocks activation, use the following command for the current terminal session:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
```

Then activate the environment again.

### 3. Install backend dependencies

```powershell
cd backend
pip install -r requirements.txt
```

### 4. Configure environment variables

Create a `.env` file inside the backend directory if one does not already exist.

Example configuration:

```env
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.0-flash
EMBEDDING_MODEL=sentence-transformers/all-MiniLM-L6-v2
TOP_K=5
MIN_RELEVANCE=0.22
```

The Gemini API key is optional.

Without a configured key, the backend uses extractive evidence-summary mode.

### 5. Build the vector index

From the `backend` directory:

```powershell
python -m app.ingest_cli
```

This extracts the supplied PDFs, creates chunks, generates embeddings, and stores them in ChromaDB.

Run ingestion again when the source PDFs or ingestion configuration change.

## Running the Application

The backend and frontend should run in separate terminal windows.

### Backend

Open the first terminal:

```powershell
cd C:\Users\siddh\Downloads\arth-fintech-assistant\backend
..\.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload --port 8000
```

If copying the activation command, use the path without a space:

```powershell
..\.venv\Scripts\Activate.ps1
```

Backend address:

```text
http://localhost:8000
```

### Frontend

Open a second terminal:

```powershell
cd C:\Users\siddh\Downloads\arth-fintech-assistant\frontend
npm install
npm run dev
```

Frontend address:

```text
http://localhost:5173
```

The frontend uses the backend URL:

```text
http://localhost:8000
```

An alternate backend URL can be configured using `VITE_API_URL` in the frontend environment.

## API Documentation

FastAPI exposes interactive API documentation at:

```text
http://localhost:8000/docs
```

### GET /api/health

Checks whether the backend is available and reports the indexed chunk count when the vector collection is initialized.

### GET /api/stats

Returns index statistics and configuration information, including:

- Indexed chunk count.
- Number of configured knowledge-base documents.
- Embedding model.
- Whether Gemini is configured.

### POST /api/ingest

Runs document ingestion.

Example request:

```json
{
  "force": true
}
```

Set `force` to `true` to rebuild the index.

### POST /api/chat

Accepts a customer question and returns an answer with source references.

Example request:

```json
{
  "question": "Which documents are accepted for KYC?",
  "top_k": 5,
  "history": []
}
```

Example response structure:

```json
{
  "answer": "Response based on retrieved FinBase policy information.",
  "mode": "extractive",
  "sources": [
    {
      "id": 1,
      "document": "KYC and Compliance",
      "file": "sample_6.pdf",
      "document_code": "sample_6",
      "page": 1,
      "section": "General / continuation",
      "relevance": 0.85,
      "excerpt": "Retrieved policy text..."
    }
  ],
  "confidence": 0.85,
  "disclaimer": "For informational support only."
}
```

The response values above illustrate the response structure; they are not claimed as an actual test result.

## Evaluation

The backend includes a retrieval evaluation script:

```text
backend/app/evaluate.py
```

Run it from the backend directory:

```powershell
python -m app.evaluate
```

The current evaluation script contains eight predefined questions covering the six knowledge-base documents.

It measures:

| Metric | Description |
|---|---|
| Expected-document Recall@5 | Whether the expected source document appears in the top five retrieved results |
| Document Precision@5 | Proportion of retrieved document results matching the expected source document |
| MRR | Mean reciprocal rank of the expected document |
| Top-1 term coverage | Coverage of selected expected terms in the highest-ranked chunk |

The script prints its results and writes:

```text
backend/evaluation_results.json
```

These are retrieval-oriented checks, not a complete human-reviewed answer-quality evaluation.

### Additional evaluation required

Before final submission, expand the evaluation dataset to approximately 20–30 questions.

Include:

- Questions covering all six PDF documents.
- Questions involving financial figures and conditions.
- Questions requiring more than one retrieved passage.
- Follow-up questions.
- Unsupported questions that should trigger abstention.

Manually assess:

- Answer correctness.
- Groundedness.
- Citation accuracy.
- Completeness.
- Hallucination rate.
- Unsupported-question handling.

Only publish measured evaluation results after running the tests and reviewing the outputs.

## Limitations

- The current evaluation set contains eight questions and requires expansion.
- Extractive mode summarizes retrieved evidence but does not provide full conversational LLM generation.
- Gemini generation requires a valid API key and network access.
- PDF extraction may flatten complex tables or lose some visual relationships.
- The current relevance threshold requires evaluation and tuning against a larger test set.
- Browser-based chat persistence is not a server-side user account or database.
- The current CORS configuration is permissive and is intended for development.
- The application has not yet been deployed as a publicly accessible production service.

## Future Improvements

- Expand the evaluation dataset to 20–30 or more reviewed questions.
- Improve table extraction and financial data validation.
- Add answer-quality and citation-quality evaluation.
- Improve conversational follow-up handling.
- Add authentication and user-specific conversation storage.
- Add rate limiting, logging, monitoring, and request validation.
- Restrict CORS to trusted frontend domains.
- Deploy the frontend and backend.
- Configure persistent production vector storage.
- Add automated integration and regression tests.

## Security Notes

- Never commit `.env` files or API credentials.
- Keep the ChromaDB storage directory out of Git unless intentionally distributing an index.
- Do not use this demonstration application to make real financial decisions.
- Production deployment requires authentication, HTTPS, secure secret management, privacy controls, monitoring, and restricted CORS.

## Demo Video

The assignment requires a maximum five-minute project explanation video.

Suggested outline:

1. **Project introduction:** Explain the problem and six-document knowledge base.
2. **Architecture:** Explain PDF ingestion, chunking, embeddings, ChromaDB, retrieval, and answer generation.
3. **Live demonstration:** Ask questions about different FinBase products.
4. **Source verification:** Show the retrieved PDF references and supporting excerpts.
5. **Abstention:** Demonstrate how unsupported questions are handled.
6. **Technical explanation:** Discuss evaluation, limitations, and future improvements.

Add the actual demo video URL here after recording and uploading it.

---

## Disclaimer

This project is an educational demonstration developed for the ARTH Python Full Stack Developer assignment. The supplied policy documents are assignment data and should not be treated as verified real-world financial advice.

Always refer to the applicable official policy and authorized FinBase support channels for account-specific decisions.
