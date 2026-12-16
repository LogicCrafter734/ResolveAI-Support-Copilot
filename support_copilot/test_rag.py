# test_rag.py
from tickets.ml_engine.pii_sanitizer import get_sanitizer
from tickets.ml_engine.generator import RAGGenerator

def run_test():
    sanitizer = get_sanitizer()
    
    # Initialize RAG generator (adjust model_name or provider as needed)
    generator = RAGGenerator(provider="ollama", model_name="llama3:8b")

    query = "Hi, I received a broken item 10 days ago. Can I return it and get my money back?"
    
    # Step 1: Sanitize
    sanitized_res = sanitizer.sanitize(query)
    sanitized_text = sanitized_res["sanitized_text"]
    print(f"Sanitized Query: {sanitized_text}\n")

    # Step 2: RAG Pipeline
    print("Querying vector stores and calling LLM...")
    rag_output = generator.generate_response(sanitized_text)

    print("\n--- RETRIEVED CONTEXT ---")
    for doc in rag_output["retrieved_context"]["policy_docs"]:
        print(f"Policy: {doc}")

    print("\n--- GENERATED COPILOT ANSWER ---")
    print(rag_output["generated_text"])

if __name__ == "__main__":
    run_test()