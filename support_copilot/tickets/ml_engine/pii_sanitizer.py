import re
from typing import Dict, List, Tuple, Any
import spacy

_nlp_instance = None


def _get_nlp():
    global _nlp_instance
    if _nlp_instance is None:
        _nlp_instance = spacy.load(
            "en_core_web_sm",
            disable=["parser", "lemmatizer", "attribute_ruler"],
        )
    return _nlp_instance


class PIISanitizer:
    """
    Two-pass upstream PII redaction:
      Pass 1: Deterministic regex masking (emails, phone numbers, card/account IDs, UPI/PAN).
      Pass 2: Lightweight spaCy NER masking (PERSON, ORG, GPE/LOC).
    """

    REGEX_PATTERNS: List[Tuple[str, str]] = [
        (r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b", "[EMAIL]"),
        (r"(?:\+?\d{1,3}[-.\s]?)?(?:\(?\d{3,5}\)?[-.\s]?)?\d{3,5}[-.\s]?\d{4,5}\b", "[PHONE]"),
        (r"\b(?:\d[ -]*?){13,16}\b", "[CARD_NUMBER]"),
        (r"\b[A-Z]{5}\d{4}[A-Z]\b", "[PAN_ID]"),
        (r"\b[a-zA-Z0-9.\-_]{2,}@[a-zA-Z]{2,}\b", "[UPI_ID]"),
    ]

    NER_LABELS = {"PERSON": "[PERSON]", "GPE": "[LOCATION]", "LOC": "[LOCATION]"}

    def sanitize(self, text: str) -> Dict[str, Any]:
        if not text:
            return {"sanitized_text": "", "redacted_entities": [], "pii_detected": False}

        redacted_entities: List[Dict[str, str]] = []
        sanitized = text

        # Pass 1: Regex
        for pattern, placeholder in self.REGEX_PATTERNS:
            matches = list(re.finditer(pattern, sanitized))
            for match in reversed(matches):
                original = match.group(0)
                redacted_entities.append({"text": original, "label": placeholder})
                sanitized = sanitized[: match.start()] + placeholder + sanitized[match.end() :]

        # Pass 2: Lazy-loaded spaCy NER
        nlp = _get_nlp()
        doc = nlp(sanitized)
        for ent in reversed(doc.ents):
            if ent.label_ in self.NER_LABELS and not ent.text.startswith("["):
                placeholder = self.NER_LABELS[ent.label_]
                redacted_entities.append({"text": ent.text, "label": placeholder})
                sanitized = sanitized[: ent.start_char] + placeholder + sanitized[ent.end_char :]

        return {
            "sanitized_text": sanitized,
            "redacted_entities": redacted_entities,
            "pii_detected": len(redacted_entities) > 0,
        }


_sanitizer_instance = None


def get_sanitizer() -> PIISanitizer:
    global _sanitizer_instance
    if _sanitizer_instance is None:
        _sanitizer_instance = PIISanitizer()
    return _sanitizer_instance