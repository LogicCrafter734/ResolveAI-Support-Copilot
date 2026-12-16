import re
from typing import Dict, List, Tuple
import spacy


class PIISanitizer:
    """
    Hybrid PII Sanitization Engine.
    Combines rule-based regular expressions with statistical Named Entity Recognition (spaCy)
    to deterministically mask Personally Identifiable Information before downstream ingestion.
    """

    def __init__(self, model_name: str = "en_core_web_sm"):
        # Load the small statistical English model
        self.nlp = spacy.load(model_name)

        # Precompiled regex patterns
        # 1. Standard emails
        self.email_pattern = re.compile(
            r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,7}\b"
        )

        # 2. 16-digit credit/debit cards (handles optional hyphens or spaces)
        self.card_pattern = re.compile(
            r"\b(?:\d{4}[-\s]?){3}\d{4}\b"
        )

        # 3. International and standard phone numbers (e.g., +91 9876543210, (123) 456-7890, 98765-43210)
        self.phone_pattern = re.compile(
            r"(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b"
        )

    def _apply_regex_masks(self, text: str) -> Tuple[str, List[Dict[str, str]]]:
        """Scans and redacts structured numerical and syntactical identifiers."""
        detected_entities = []

        # Mask Credit/Debit Cards
        for match in self.card_pattern.findall(text):
            detected_entities.append({"type": "CREDIT_CARD", "value": match})
        masked_text = self.card_pattern.sub("[REDACTED_CARD]", text)

        # Mask Emails
        for match in self.email_pattern.findall(masked_text):
            detected_entities.append({"type": "EMAIL", "value": match})
        masked_text = self.email_pattern.sub("[REDACTED_EMAIL]", masked_text)

        # Mask Phone Numbers
        for match in self.phone_pattern.findall(masked_text):
            detected_entities.append({"type": "PHONE", "value": match})
        masked_text = self.phone_pattern.sub("[REDACTED_PHONE]", masked_text)

        return masked_text, detected_entities

    def _apply_spacy_ner_masks(self, text: str) -> Tuple[str, List[Dict[str, str]]]:
        """Scans context for entities via Named Entity Recognition."""
        doc = self.nlp(text)
        detected_entities = []

        # Tag mappings for supported spaCy labels
        tag_map = {
            "PERSON": "[REDACTED_NAME]",
            "ORG": "[REDACTED_ORG]",
            "GPE": "[REDACTED_LOCATION]"
        }

        # Filter entities matching target classes
        entities_to_mask = [
            ent for ent in doc.ents if ent.label_ in tag_map
        ]

        if not entities_to_mask:
            return text, detected_entities

        # Process replacements in reverse order by character offsets to avoid index shifting
        entities_to_mask.sort(key=lambda x: x.start_char, reverse=True)
        sanitized_chars = list(text)

        for ent in entities_to_mask:
            replacement_tag = tag_map[ent.label_]
            detected_entities.append({
                "type": ent.label_,
                "value": ent.text
            })
            sanitized_chars[ent.start_char:ent.end_char] = list(replacement_tag)

        # Restore detected entities to original left-to-right order
        detected_entities.reverse()
        return "".join(sanitized_chars), detected_entities

    def sanitize(self, raw_text: str) -> Dict[str, object]:
        """
        Executes the end-to-end sanitization pipeline.

        Returns:
            dict containing:
                - 'sanitized_text': String scrubbed of sensitive PII.
                - 'entities_detected': List of all identified entity dictionaries.
                - 'has_pii': Boolean indicating if any PII was detected.
        """
        if not raw_text or not raw_text.strip():
            return {
                "sanitized_text": raw_text,
                "entities_detected": [],
                "has_pii": False
            }

        # Step 1: Run regex sanitization
        intermediate_text, regex_entities = self._apply_regex_masks(raw_text)

        # Step 2: Run spaCy NER sanitization on masked output
        final_text, ner_entities = self._apply_spacy_ner_masks(intermediate_text)

        all_detected = regex_entities + ner_entities

        return {
            "sanitized_text": final_text,
            "entities_detected": all_detected,
            "has_pii": len(all_detected) > 0
        }


# Global lazy-initialized singleton
_sanitizer_instance = None

def get_sanitizer() -> PIISanitizer:
    global _sanitizer_instance
    if _sanitizer_instance is None:
        _sanitizer_instance = PIISanitizer()
    return _sanitizer_instance