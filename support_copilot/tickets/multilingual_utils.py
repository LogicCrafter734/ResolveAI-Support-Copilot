import os
import re
import spacy

_nlp_en = None
_nlp_xx = None

DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")

# Layer 1: Deterministic regex for structured PII (runs 100% locally)
EMAIL_RE = re.compile(r"\b[\w.+-]+@[\w-]+\.[\w.-]+\b")
PHONE_RE = re.compile(r"(?<!\d)(?:\+91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)")
AADHAAR_RE = re.compile(r"\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b")
PAN_RE = re.compile(r"\b[A-Z]{5}\d{4}[A-Z]\b")

# Layer 2: Contextual self-introduction patterns (EN / Hinglish / Devanagari)
INTRO_PATTERNS = [
    # Hinglish / English: "Mera naam Rahul Sharma hai", "my name is Amit", "main Priya hoon"
    re.compile(
        r"(?i)\b(?:mera naam|my name is|this is|i am|main)\s+"
        r"([A-Za-z][a-z]+(?:\s+[A-Za-z][a-z]+)?)(?=\s+(?:hai|hain|hoon|hun|speaking|calling|here)\b|[.,!?]|$)"
    ),
    # Devanagari: "मेरा नाम प्रिया शर्मा है", "मैं राहुल हूँ"
    re.compile(
        r"(?:मेरा नाम|मैं)\s+([\u0900-\u097F]+(?:\s+[\u0900-\u097F]+)?)(?=\s*(?:हूँ|हूं|है|हैं|बोल|[।,!?]|$))"
    ),
]

PLACEHOLDERS = {"[PERSON]", "[EMAIL]", "[PHONE]", "[GOV_ID]"}

# Lightweight cue words solely to decide whether to call Groq for EN translation
HINGLISH_CUES = {
    "mera", "meri", "mere", "naam", "hai", "hain", "nahi", "nhi",
    "kab", "kya", "kaise", "kahan", "kyun", "milega", "milegi", "chahiye",
    "karo", "karu", "krna", "paise", "bhai", "madad", "batao", "mujhe",
    "aapka", "humara", "toot", "gaya", "gayi",
}


def _get_nlp_en():
    global _nlp_en
    if _nlp_en is None:
        _nlp_en = spacy.load("en_core_web_sm")
    return _nlp_en


def _get_nlp_xx():
    global _nlp_xx
    if _nlp_xx is None:
        _nlp_xx = spacy.load("xx_ent_wiki_sm")
    return _nlp_xx


def needs_english_normalization(text: str) -> bool:
    """Returns True if the query contains Devanagari script or Hinglish phrasing."""
    if DEVANAGARI_RE.search(text):
        return True
    words = set(re.findall(r"[a-zA-Z]+", text.lower()))
    return len(words & HINGLISH_CUES) >= 2


def sanitize_pii_multilingual(raw_text: str) -> str:
    """
    100% local, Render-friendly PII redaction:
    1. Structured PII regex (email, phone, Aadhaar, PAN).
    2. Contextual self-introduction regex (EN / Hinglish / Hindi).
    3. Script-gated lightweight spaCy NER:
       - Devanagari text -> xx_ent_wiki_sm
       - Latin text (EN/Hinglish) -> en_core_web_sm (capitalized spans only)
    """
    # Layer 1: Structured PII
    text = EMAIL_RE.sub("[EMAIL]", raw_text)
    text = PHONE_RE.sub("[PHONE]", text)
    text = AADHAAR_RE.sub("[GOV_ID]", text)
    text = PAN_RE.sub("[GOV_ID]", text)

    # Layer 2: Contextual introductions
    for pattern in INTRO_PATTERNS:
        text = pattern.sub(lambda m: m.group(0).replace(m.group(1), "[PERSON]", 1), text)

    # Layer 3: Script-gated lightweight NER
    has_devanagari = bool(DEVANAGARI_RE.search(text))
    nlp = _get_nlp_xx() if has_devanagari else _get_nlp_en()
    doc = nlp(text)

    for ent in sorted(doc.ents, key=lambda e: e.start_char, reverse=True):
        if ent.label_ not in {"PERSON", "PER"}:
            continue
        ent_text = ent.text.strip()
        if not ent_text or ent_text in PLACEHOLDERS or ent_text.startswith("["):
            continue
        # On Latin script (English/Hinglish), require capitalization to avoid
        # false positives on lowercase words like "kab", "kaise", or "milega".
        if not has_devanagari and not ent_text[0].isupper():
            continue
        text = text[: ent.start_char] + "[PERSON]" + text[ent.end_char :]

    return text


def normalize_for_rag(sanitized_text: str, groq_client) -> str:
    """
    Translates already-sanitized Hindi or Hinglish text into English
    for ChromaDB retrieval while preserving placeholders verbatim.
    """
    if not needs_english_normalization(sanitized_text):
        return sanitized_text

    model_name = os.getenv("GROQ_MODEL", "qwen/qwen3.8-27b").strip()

    resp = groq_client.chat.completions.create(
        model=model_name,
        temperature=0,
        messages=[
            {
                "role": "system",
                "content": (
                    "Translate the user's Hindi or Hinglish customer support message into clear English. "
                    "Preserve placeholders like [PERSON], [EMAIL], [PHONE], [GOV_ID], and order IDs verbatim. "
                    "Output only the English translation."
                ),
            },
            {"role": "user", "content": sanitized_text},
        ],
    )
    return resp.choices[0].message.content.strip()