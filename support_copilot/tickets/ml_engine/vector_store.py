import os
import chromadb
from chromadb.utils import embedding_functions

class VectorStoreManager:
    def __init__(self, persist_directory: str = "./chroma_db"):
        self.client = chromadb.PersistentClient(path=persist_directory)
        # Multilingual embedding model maps Hindi, Hinglish, and English into the same vector space
        self.embedding_fn = embedding_functions.SentenceTransformerEmbeddingFunction(
            model_name="paraphrase-multilingual-MiniLM-L12-v2"
        )

    def get_policies_collection(self):
        return self.client.get_or_create_collection(
            name="company_policies",
            embedding_function=self.embedding_fn,
            metadata={"hnsw:space": "cosine"}
        )

    def get_episodic_collection(self):
        return self.client.get_or_create_collection(
            name="episodic_memory",
            embedding_function=self.embedding_fn,
            metadata={"hnsw:space": "cosine"}
        )

_vector_store = None

def get_vector_store() -> VectorStoreManager:
    global _vector_store
    if _vector_store is None:
        _vector_store = VectorStoreManager()
    return _vector_store