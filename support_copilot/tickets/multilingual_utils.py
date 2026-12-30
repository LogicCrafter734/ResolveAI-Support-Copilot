import re
import spacy

_nlp_en = None
_nlp_xx = None

DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")
EMAIL_RE = re.compile(r"\b[\w.+-]+@[\w-]+\.[\w.-]+\b")
IN_PHONE_RE = re.compile(r"(?<!\d)(?:\+91[\s-]?)?[6-9]\d{9}(?!\d)")

# Catches common Hindi & Hinglish self-introductions
HINDI_NAME_PATTERNS = [
    re.compile(r"(?i)\b(?:mera naam|my name is|main|i am)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\b"),
    re.compile(r"(?:मेरा नाम|मैं)\s+([\u0900-\u097F]+(?:\s+[\u0900-\u097F]+)?)\s*(?:हूँ|है|हूं)?"),
]

# Lightweight cue words to detect Hinglish without loading an extra ML model
HINGLISH_CUES = {
    "mera", "meri", "mere", "naam", "hai", "hain", "nahi", "nhi",
    "kab", "kya", "kaise", "milega", "chahiye", "karo", "krna", "paise",
    "order", "refund", "bhai", "madad", "batao", "mujhe", "aapka", "humara",
}


def _get_nlp_models():
    global _nlp_en, _nlp_xx
    if _nlp_en is None:
        _nlp_en = spacy.load("en_core_web_sm")
    if _nlp_xx is None:
        _nlp_xx = spacy.load("xx_ent_wiki_sm")
    return _nlp_en, _nlp_xx


def needs_english_normalization(text: str) -> bool:
    """Returns True if the query contains Devanagari script or Hinglish cues."""
    if DEVANAGARI_RE.search(text):
        return True
    words = set(re.findall(r"[a-zA-Z]+", text.lower()))
    return len(words & HINGLISH_CUES) >= 2


def sanitize_pii_multilingual(raw_text: str) -> str:
    """Redacts Indian phone numbers, emails, and English/Hindi/Hinglish person names."""
    text = IN_PHONE_RE.sub("[PHONE]", raw_text)
    text = EMAIL_RE.sub("[EMAIL]", text)

    for pattern in HINDI_NAME_PATTERNS:
        text = pattern.sub(lambda m: m.group(0).replace(m.group(1), "[PERSON]"), text)

    nlp_en, nlp_xx = _get_nlp_models()
    for nlp in (nlp_en, nlp_xx):
        doc = nlp(text)
        for ent in sorted(doc.ents, key=lambda e: e.start_char, reverse=True):
            if ent.label_ in {"PERSON", "PER"} and ent.text not in {"[PERSON]", "[EMAIL]", "[PHONE]"}:
                text = text[: ent.start_char] + "[PERSON]" + text[ent.end_char :]

    return text


def normalize_for_rag(text: str, groq_client) -> str:
    """
    Translates Hindi or Hinglish text into English for ChromaDB retrieval
    while preserving placeholders like [PERSON], [PHONE], and [EMAIL].
    """
    if not needs_english_normalization(text):
        return text

    resp = groq_client.chat.completions.create(
        model="llama-3.1-8b-instant",
        temperature=0,
        messages=[
            {
                "role": "system",
                "content": (
                    "Translate the user's Hindi or Hinglish customer support message into clear English. "
                    "Preserve placeholders like [PERSON], [EMAIL], [PHONE], and order IDs verbatim. "
                    "Output only the English translation."
                ),
            },
            {"role": "user", "content": text},
        ],
    )
    return resp.choices[0].message.content.strip()