# test_sanitizer.py
from tickets.ml_engine.pii_sanitizer import get_sanitizer

def run_test():
    sanitizer = get_sanitizer()

    sample_query = (
        "Hello, my name is Alice Walker. I am calling from Google in London. "
        "My account email is alice.support@testcorp.com, my phone number is +1-555-234-5678, "
        "and my card charged was 4111-2222-3333-4444. Can you refund me?"
    )

    result = sanitizer.sanitize(sample_query)

    print("\n--- ORIGINAL INPUT ---")
    print(sample_query)

    print("\n--- SANITIZED OUTPUT ---")
    print(result["sanitized_text"])

    print("\n--- DETECTED ENTITIES ---")
    for entity in result["entities_detected"]:
        print(f"[{entity['type']}]: {entity['value']}")

if __name__ == "__main__":
    run_test()