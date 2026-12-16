import os
from pathlib import Path
import chromadb
from chromadb.utils import embedding_functions


def _build_embedding_function():
    use_light = os.getenv("RENDER") or os.getenv("USE_LIGHT_EMBEDDINGS", "True") == "True"
    if not use_light:
        try:
            return embedding_functions.SentenceTransformerEmbeddingFunction(
                model_name="paraphrase-multilingual-MiniLM-L12-v2"
            )
        except Exception:
            pass
    return embedding_functions.DefaultEmbeddingFunction()


class VectorStore:
    """
    Dual-collection ChromaDB wrapper for institutional policies and episodic memory.
    """

    def __init__(self, persist_dir: str | None = None):
        base_dir = Path(__file__).resolve().parents[2]
        db_path = persist_dir or os.getenv("CHROMA_PERSIST_DIR", str(base_dir / "chroma_db"))
        self.client = chromadb.PersistentClient(path=db_path)
        self.embedding_fn = _build_embedding_function()

    def get_policies_collection(self):
        return self.client.get_or_create_collection(
            name="company_policies",
            embedding_function=self.embedding_fn,
            metadata={"hnsw:space": "cosine"},
        )

    def get_episodic_collection(self):
        return self.client.get_or_create_collection(
            name="episodic_memory",
            embedding_function=self.embedding_fn,
            metadata={"hnsw:space": "cosine"},
        )


_vector_store_instance = None


def get_vector_store() -> VectorStore:
    global _vector_store_instance
    if _vector_store_instance is None:
        _vector_store_instance = VectorStore()
    return _vector_store_instance