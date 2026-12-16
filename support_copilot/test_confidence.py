# test_confidence.py
from tickets.ml_engine.confidence import get_confidence_scorer

def run_confidence_test():
    scorer = get_confidence_scorer()

    # Scenario 1: Grounded answer with strong context match
    grounded_context = {
        "policy_docs": [
            "Section: Return and Refund Policy. Items purchased within 30 days of delivery are eligible for a full refund."
        ],
        "policy_distances": [0.18],  # Strong match (< 0.20)
        "episodic_docs": [],
        "episodic_distances": []
    }
    grounded_answer = "You are eligible for a full refund if you return the item within 30 days of delivery."

    res1 = scorer.evaluate(grounded_answer, grounded_context)
    print("\n--- TEST CASE 1: GROUNDED ANSWER ---")
    print(f"Confidence Score: {res1['confidence_score']} (Threshold: {res1['operational_threshold']})")
    print(f"Escalate to Agent? {res1['escalate_to_agent']}")
    print(f"Diagnostics: {res1['diagnostics']}")

    # Scenario 2: Hallucinated numbers/policies not in context
    hallucinated_answer = "We offer a 90 days warranty and will give you a 50% cash bonus on all purchases."
    res2 = scorer.evaluate(hallucinated_answer, grounded_context)
    print("\n--- TEST CASE 2: HALLUCINATED NUMBERS ---")
    print(f"Confidence Score: {res2['confidence_score']} (Threshold: {res2['operational_threshold']})")
    print(f"Escalate to Agent? {res2['escalate_to_agent']}")
    print(f"Diagnostics: {res2['diagnostics']}")

    # Scenario 3: Poor vector retrieval match (distance > 0.45)
    poor_context = {
        "policy_docs": [
            "Section: Shipping Policy. Standard shipping takes 3 to 5 business days."
        ],
        "policy_distances": [0.62],  # Poor semantic match
        "episodic_docs": [],
        "episodic_distances": []
    }
    unrelated_answer = "Standard shipping takes 3 to 5 business days."
    res3 = scorer.evaluate(unrelated_answer, poor_context)
    print("\n--- TEST CASE 3: POOR CONTEXT RELEVANCE ---")
    print(f"Confidence Score: {res3['confidence_score']} (Threshold: {res3['operational_threshold']})")
    print(f"Escalate to Agent? {res3['escalate_to_agent']}")
    print(f"Diagnostics: {res3['diagnostics']}")

if __name__ == "__main__":
    run_confidence_test()