import re
from typing import Dict, List, Any


class ConfidenceEvaluator:
    """
    Evaluates RAG grounding and response certainty across English, Hindi, and Hinglish.
    Scores >= 0.80 pass for autonomous dispatch; scores < 0.80 escalate to human review.
    """

    def __init__(self, threshold: float = 0.80):
        self.threshold = threshold

        # Refusal / fallback phrases in English, Hindi, and Hinglish
        self.uncertainty_phrases = [
            "do not have sufficient policy details",
            "do not have sufficient information",
            "connect you to a human agent",
            "connect you with a specialist",
            "insufficient information",
            "not mentioned in the provided",
            "cannot verify",
            "पर्याप्त जानकारी नहीं है",
            "विशेषज्ञ से जोड़",
            "मानव एजेंट",
            "paryapt jankari nahi hai",
            "human agent se connect",
        ]

    def _extract_english_keywords(self, text: str) -> set:
        """Extracts meaningful ASCII content words (>= 4 chars) for English grounding checks."""
        stopwords = {
            "what", "when", "where", "which", "would", "could", "should",
            "about", "their", "there", "these", "those", "please", "thank",
            "thanks", "hello", "help", "with", "from", "have", "does", "your"
        }
        words = re.findall(r"\b[a-zA-Z]{4,}\b", text.lower())
        return {w for w in words if w not in stopwords}

    def evaluate(
        self,
        sanitized_query: str,
        generated_text: str,
        retrieved_context: Dict[str, List[Any]],
        language: str = "en",
    ) -> Dict[str, Any]:
        """
        Computes a normalized confidence score in [0.0, 1.0].
        """
        policy_docs = retrieved_context.get("policy_docs", [])
        episodic_docs = retrieved_context.get("episodic_docs", [])
        policy_distances = retrieved_context.get("policy_distances", [])
        episodic_distances = retrieved_context.get("episodic_distances", [])

        all_docs = policy_docs + episodic_docs
        all_distances = [
            d for d in (policy_distances + episodic_distances) if d is not None
        ]

        # 1. Empty retrieval or empty generation -> immediate escalation
        if not all_docs or not all_distances or not generated_text.strip():
            return {
                "confidence_score": 0.25,
                "escalate": True,
                "reason": "No matching policy or episodic vector context retrieved.",
            }

        # 2. Best semantic match distance (cosine distance: 0.0 = exact match, 1.0 = orthogonal)
        min_distance = float(min(all_distances))

        # Calibrated curve for paraphrase-multilingual-MiniLM-L12-v2:
        # Cross-lingual queries (Hindi -> English policy) typically yield distances around 0.25 - 0.44.
        if min_distance <= 0.45:
            retrieval_score = 1.0 - (min_distance * 0.40)  # 0.45 -> 0.820 (passes 0.80 gate)
        elif min_distance <= 0.65:
            retrieval_score = 0.82 - ((min_distance - 0.45) * 1.60)  # drops below 0.80 rapidly
        else:
            retrieval_score = max(0.10, 1.0 - min_distance)

        # Bonus boost when an exact or near-exact match exists in agent-verified episodic memory
        if episodic_distances and min(episodic_distances) <= 0.38:
            retrieval_score = min(0.98, retrieval_score + 0.05)

        # 3. Lexical grounding check (applied only for English queries to avoid penalizing Devanagari/Hinglish)
        grounding_modifier = 0.0
        if language == "en":
            query_keywords = self._extract_english_keywords(sanitized_query)
            context_blob = " ".join(all_docs).lower()
            if query_keywords:
                matched = sum(1 for kw in query_keywords if kw in context_blob)
                overlap_ratio = matched / len(query_keywords)
                if overlap_ratio == 0.0 and min_distance > 0.35:
                    grounding_modifier = -0.12
                elif overlap_ratio >= 0.5:
                    grounding_modifier = 0.03

        final_confidence = round(
            min(0.99, max(0.05, retrieval_score + grounding_modifier)), 4
        )

        # 4. Hard guardrail if the LLM itself emitted an uncertainty/refusal disclaimer
        lower_output = generated_text.lower()
        if any(phrase in lower_output for phrase in self.uncertainty_phrases):
            final_confidence = min(final_confidence, 0.40)

        escalate = final_confidence < self.threshold

        return {
            "confidence_score": final_confidence,
            "escalate": escalate,
            "min_distance": round(min_distance, 4),
            "threshold": self.threshold,
        }


_evaluator = None


def get_confidence_evaluator() -> ConfidenceEvaluator:
    global _evaluator
    if _evaluator is None:
        _evaluator = ConfidenceEvaluator(threshold=0.80)
    return _evaluator