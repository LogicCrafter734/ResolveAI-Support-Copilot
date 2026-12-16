import os
import requests
from typing import Dict, List, Any
from groq import Groq
from .vector_store import get_vector_store


class RAGGenerator:
    """
    Retrieves relevant chunks from ChromaDB (company_policies + episodic_memory)
    and synthesizes a grounded answer via Groq (cloud) or Ollama (local) in the user's selected language.
    """

    def __init__(
        self,
        model_name: str = "llama3",
        ollama_url: str = "http://127.0.0.1:11434/api/generate",
    ):
        self.model_name = os.getenv("OLLAMA_MODEL", model_name)
        self.ollama_url = os.getenv("OLLAMA_URL", ollama_url)
        self.groq_api_key = os.getenv("GROQ_API_KEY")
        self.groq_model = os.getenv("GROQ_MODEL", "openai/gpt-oss-20b")
        self.vector_store = get_vector_store()

    def retrieve_context(self, sanitized_query: str, n_results: int = 3) -> Dict[str, List[Any]]:
        policy_coll = self.vector_store.get_policies_collection()
        episodic_coll = self.vector_store.get_episodic_collection()

        policy_docs, policy_distances, policy_metas = [], [], []
        if policy_coll.count() > 0:
            p_res = policy_coll.query(
                query_texts=[sanitized_query],
                n_results=min(n_results, policy_coll.count()),
            )
            policy_docs = p_res.get("documents", [[]])[0]
            policy_distances = p_res.get("distances", [[]])[0]
            policy_metas = p_res.get("metadatas", [[]])[0]

        episodic_docs, episodic_distances, episodic_metas = [], [], []
        if episodic_coll.count() > 0:
            e_res = episodic_coll.query(
                query_texts=[sanitized_query],
                n_results=min(2, episodic_coll.count()),
            )
            episodic_docs = e_res.get("documents", [[]])[0]
            episodic_distances = e_res.get("distances", [[]])[0]
            episodic_metas = e_res.get("metadatas", [[]])[0]

        return {
            "policy_docs": policy_docs,
            "policy_distances": policy_distances,
            "policy_metadatas": policy_metas,
            "episodic_docs": episodic_docs,
            "episodic_distances": episodic_distances,
            "episodic_metadatas": episodic_metas,
        }

    def assemble_prompt(
        self,
        sanitized_query: str,
        retrieved_context: Dict[str, List[Any]],
        language: str = "en",
    ) -> str:
        policy_docs = retrieved_context.get("policy_docs", [])
        policies = "\n".join([f"- {doc}" for doc in policy_docs]) if policy_docs else "None available."

        episodic_docs = retrieved_context.get("episodic_docs", [])
        episodic_metas = retrieved_context.get("episodic_metadatas", [])
        episodic_lines = []
        for i, doc in enumerate(episodic_docs):
            meta = episodic_metas[i] if i < len(episodic_metas) and episodic_metas[i] else {}
            original_q = meta.get("query", "Past resolved inquiry")
            episodic_lines.append(f"Example Query: {original_q}\nVerified Solution: {doc}")

        resolutions = "\n\n".join(episodic_lines) if episodic_lines else "None available."

        language_rules = {
            "en": "Respond clearly, concisely, and politely in English.",
            "hi": "Respond politely and clearly in Hindi (Devanagari script, e.g., हिन्दी). Translate the policy facts accurately into Hindi.",
            "hinglish": "Respond in natural, friendly Hinglish (Hindi words written in the Roman/English alphabet).",
        }
        lang_instruction = language_rules.get(language, language_rules["en"])

        return f"""You are an enterprise AI customer support assistant.
Answer the customer's question using ONLY the provided Institutional Policies and Past Verified Resolutions.
{lang_instruction}

- Provide a direct, helpful answer grounded strictly in the context below.
- Do not mention internal systems, vector databases, or confidence scores.
- Only say you do not have sufficient information if neither the policies nor past resolutions contain relevant facts.

=== INSTITUTIONAL POLICIES ===
{policies}

=== PAST VERIFIED RESOLUTIONS ===
{resolutions}

=== CUSTOMER QUERY ===
{sanitized_query}

=== ASSISTANT RESPONSE ===
"""

    def _generate_groq(self, prompt: str) -> str:
        client = Groq(api_key=self.groq_api_key)
        completion = client.chat.completions.create(
            model=self.groq_model,
            messages=[{"role": "user", "content": prompt}],
            temperature=0.2,
        )
        return (completion.choices[0].message.content or "").strip()

    def _generate_ollama(self, prompt: str) -> str:
        response = requests.post(
            self.ollama_url,
            json={
                "model": self.model_name,
                "prompt": prompt,
                "stream": False,
                "options": {"temperature": 0.2},
            },
            timeout=60,
        )
        response.raise_for_status()
        return response.json().get("response", "").strip()

    def generate_response(self, sanitized_query: str, language: str = "en") -> Dict[str, Any]:
        context = self.retrieve_context(sanitized_query)
        prompt = self.assemble_prompt(sanitized_query, context, language=language)

        if self.groq_api_key:
            output_text = self._generate_groq(prompt)
        else:
            output_text = self._generate_ollama(prompt)

        return {
            "generated_text": output_text,
            "prompt_used": prompt,
            "retrieved_context": context,
        }


_generator_instance = None


def get_rag_generator() -> RAGGenerator:
    global _generator_instance
    if _generator_instance is None:
        _generator_instance = RAGGenerator()
    return _generator_instance