"""PDF ingestion and grounded RAG retrieval for the FinBase knowledge base."""
import re, hashlib, json
from pathlib import Path
from typing import List, Dict, Any
import fitz
import chromadb
from sentence_transformers import SentenceTransformer
from .config import DATA_DIR, CHROMA_DIR, EMBEDDING_MODEL, TOP_K, MIN_RELEVANCE

_client = None
_collection = None
_model = None

def resources():
    global _client, _collection, _model
    if _model is None:
        _model = SentenceTransformer(EMBEDDING_MODEL)
    if _client is None:
        CHROMA_DIR.mkdir(parents=True, exist_ok=True)
        _client = chromadb.PersistentClient(path=str(CHROMA_DIR))
        _collection = _client.get_or_create_collection('finbase_knowledge', metadata={'hnsw:space':'cosine'})
    return _collection, _model

def clean_text(text: str) -> str:
    text = text.replace('\u0000',' ').replace('\u00a0',' ')
    text = re.sub(r'(?<=\w)-\n(?=\w)', '', text)
    text = re.sub(r'[ \t]+', ' ', text)
    text = re.sub(r'\n{3,}', '\n\n', text)
    return text.strip()

def split_chunks(text: str, size: int = 1050, overlap: int = 140) -> List[str]:
    # Paragraph-aware splitting preserves policy clauses and table row groups as much as possible.
    paras = [p.strip() for p in re.split(r'\n\s*\n', text) if p.strip()]
    chunks, current = [], ''
    for para in paras:
        if len(para) > size:
            if current: chunks.append(current); current = ''
            start = 0
            while start < len(para):
                piece = para[start:start+size]
                if piece.strip(): chunks.append(piece.strip())
                start += size-overlap
            continue
        candidate = (current + '\n\n' + para).strip() if current else para
        if len(candidate) <= size: current = candidate
        else:
            if current: chunks.append(current)
            tail = current[-overlap:] if current else ''
            current = (tail + '\n' + para).strip()
    if current: chunks.append(current)
    return [c for c in chunks if len(c) > 35]

def ingest(force: bool = False) -> Dict[str, Any]:
    collection, model = resources()
    if collection.count() and not force:
        return {'status':'already_indexed','chunks':collection.count(),'message':'Use force=true to rebuild the index.'}
    if force and collection.count():
        ids = collection.get(include=[])['ids']
        if ids: collection.delete(ids=ids)
    pdfs = sorted(DATA_DIR.glob('*.pdf'))
    if not pdfs: raise RuntimeError(f'No PDFs found in {DATA_DIR}')
    ids, docs, metas = [], [], []
    for pdf in pdfs:
        doc = fitz.open(pdf)
        title = clean_text(doc[0].get_text()).split('\n')[0] if len(doc) else pdf.stem
        doc_code_match = re.search(r'Document Code:\s*([^\n]+)', clean_text(doc[0].get_text()) if len(doc) else '')
        doc_code = doc_code_match.group(1).strip() if doc_code_match else pdf.stem
        for page_no, page in enumerate(doc, start=1):
            page_text = clean_text(page.get_text(sort=True))
            if not page_text: continue
            # Section heading context is carried into chunks, including on continuation pages.
            sections = re.findall(r'(?:Section\s+\d+[^\n]*|Section\s+[A-Z0-9-]+[^\n]*)', page_text, re.I)
            section = sections[0][:180] if sections else 'General / continuation'
            for idx, chunk in enumerate(split_chunks(page_text)):
                stable = hashlib.sha1(f'{pdf.name}:{page_no}:{idx}:{chunk}'.encode()).hexdigest()[:20]
                ids.append(stable); docs.append(chunk)
                metas.append({'source':pdf.name,'title':title[:220],'document_code':doc_code[:100], 'page':page_no,'section':section,'chunk_index':idx})
        doc.close()
    batch = 64
    for start in range(0,len(docs),batch):
        texts = docs[start:start+batch]
        vectors = model.encode(texts, normalize_embeddings=True).tolist()
        collection.add(ids=ids[start:start+batch], documents=texts, metadatas=metas[start:start+batch], embeddings=vectors)
    return {'status':'indexed','documents':len(pdfs),'chunks':len(docs),'files':[p.name for p in pdfs]}

def retrieve(query: str, top_k: int = TOP_K):
    collection, model = resources()
    if collection.count() == 0: ingest()
    qv = model.encode([query], normalize_embeddings=True).tolist()[0]
    result = collection.query(query_embeddings=[qv], n_results=min(max(1,top_k),collection.count()), include=['documents','metadatas','distances'])
    hits=[]
    for text,meta,distance in zip(result['documents'][0],result['metadatas'][0],result['distances'][0]):
        relevance = max(0.0, min(1.0, 1.0-float(distance)))
        hits.append({'text':text,'metadata':meta,'relevance':round(relevance,4)})
    return hits
