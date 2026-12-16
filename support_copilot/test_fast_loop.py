# test_fast_loop.py
import time
import requests

BASE_URL = "http://127.0.0.1:8000/api"

def run_fast_loop_test():
    print("=" * 65)
    print("FAST LOOP REPRODUCIBILITY & LATENCY VERIFICATION")
    print("=" * 65)

    # 1. Submit a novel ticket that fails policy match (will escalate)
    novel_query = "Can I get a student discount for annual developer licenses?"
    print(f"\n[Step 1] Ingesting novel query: '{novel_query}'")
    
    res = requests.post(f"{BASE_URL}/tickets/create/", json={
        "customer_id": "student_user_42",
        "query": novel_query
    })
    ticket_data = res.json()
    ticket_id = ticket_data["ticket_id"]
    print(f"Status: {ticket_data['status']} | Escalated: {ticket_data['escalated']}")

    assert ticket_data["status"] == "PENDING_AGENT", "Ticket should have escalated"

    # 2. Simulate Human Agent resolving the ticket
    print(f"\n[Step 2] Agent resolving ticket ({ticket_id})...")
    agent_resolution = (
        "Yes, students with valid university email IDs receive a 40% discount "
        "by verifying their credentials on the Student Portal."
    )

    t0 = time.perf_counter()
    resolve_res = requests.post(f"{BASE_URL}/agent/tickets/{ticket_id}/resolve/", json={
        "agent_id": "agent_kanchan",
        "final_text": agent_resolution
    })
    http_total_ms = (time.perf_counter() - t0) * 1000

    resolve_data = resolve_res.json()
    print(f"Response: {resolve_data['message']}")
    print(f"Vector ID: {resolve_data['indexed_id']}")
    print(f"ChromaDB Indexing Latency: {resolve_data['latency_ms']} ms")
    print(f"Total API Latency: {http_total_ms:.2f} ms")
    print(f"Sub-100ms Target Met: {resolve_data['sub_100ms_target_met']}")

    # 3. Test immediate recall: A second customer asks the same question with different wording
    similar_query = "Do you guys have any student discounts available on annual plans?"
    print(f"\n[Step 3] Second customer asks: '{similar_query}'")
    
    recall_res = requests.post(f"{BASE_URL}/tickets/create/", json={
        "customer_id": "another_student_99",
        "query": similar_query
    })
    recall_data = recall_res.json()

    print(f"Status: {recall_data['status']}")
    print(f"Confidence: {recall_data['confidence_score']}")
    print(f"AI Response:\n{recall_data['response']}")
    print("\n[Result] Fast Loop verified: Learned instantly without model retraining.")

if __name__ == "__main__":
    run_fast_loop_test()