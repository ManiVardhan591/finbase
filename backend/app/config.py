import os
from pathlib import Path
from dotenv import load_dotenv
load_dotenv()
BASE_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = Path(os.getenv('DATA_DIR', BASE_DIR / 'data'))
CHROMA_DIR = Path(os.getenv('CHROMA_DIR', BASE_DIR / 'storage/chroma'))
EMBEDDING_MODEL = os.getenv('EMBEDDING_MODEL', 'sentence-transformers/all-MiniLM-L6-v2')
GEMINI_API_KEY = os.getenv('GEMINI_API_KEY', '').strip()
GEMINI_MODEL = os.getenv('GEMINI_MODEL', 'gemini-2.0-flash')
TOP_K = int(os.getenv('TOP_K', '5'))
MIN_RELEVANCE = float(os.getenv('MIN_RELEVANCE', '0.22'))
