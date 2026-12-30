import os
import time
from dotenv import load_dotenv
from groq import Groq
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import Ticket, ResolutionLog
from .permissions import IsSupportAgent
from .multilingual_utils import sanitize_pii_multilingual, normalize_for_rag
from tickets.ml_engine.vector_store import get_vector_store

load_dotenv()

_groq_client = None


def get_groq_client():
    global _groq_client
    if _groq_client is None:
        api_key = (os.getenv("GROQ_API_KEY") or "").strip()
        if not api_key:
            raise ValueError("GROQ_API_KEY is missing. Set it in your .env file or environment.")
        _groq_client = Groq(api_key=api_key)
    return _groq_client


CONFIDENCE_THRESHOLD = 0.80


class ThrottledTokenObtainPairView(TokenObtainPairView):
    """Rate-limited JWT login endpoint (5 requests/minute per IP)."""

    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"


def _distance_to_confidence(distance: float) -> float:
    """Converts ChromaDB L2/cosine distance to a 0.0–1.0 confidence score."""
    return max(0.0, min(1.0, round(1.0 - (distance / 2.0), 4)))


def _generate_support_reply(sanitized_user_text: str, context_docs: list[str]) -> str:
    """
    Generates a policy-grounded reply using Groq.
    Replies in the exact same language (English, Hindi, or Hinglish) as the customer.
    """
    context_block = "\n\n---\n\n".join(context_docs) if context_docs else "No matching policy found."
    model_name = os.getenv("GROQ_MODEL", "qwen/qwen3.8-27b").strip()

    completion = get_groq_client().chat.completions.create(
        model=model_name,
        temperature=0.2,
        messages=[
            {
                "role": "system",
                "content": (
                    "You are ResolveAI, a helpful and accurate customer support copilot. "
                    "Answer the customer's question strictly using the provided support context. "
                    "If the context does not contain enough information, provide a polite, safe draft "
                    "for a human support agent to review. "
                    "IMPORTANT: Reply in the exact same language (English, Hindi, or Hinglish) "
                    "as the customer's message."
                ),
            },
            {
                "role": "user",
                "content": (
                    f"Support Context:\n{context_block}\n\n"
                    f"Customer Message:\n{sanitized_user_text}"
                ),
            },
        ],
    )
    return completion.choices[0].message.content.strip()


# ------------------------------------------------------------------
# 1. Public Customer Endpoint (Local PII Redaction + Multilingual RAG)
# ------------------------------------------------------------------
@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([ScopedRateThrottle])
def create_ticket(request):
    raw_text = (request.data.get("raw_text") or "").strip()
    customer_id = (request.data.get("customer_id") or "guest").strip()

    if not raw_text:
        return Response(
            {"error": "raw_text is required."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    # 1. 100% local PII redaction BEFORE anything is sent to Groq
    sanitized_text = sanitize_pii_multilingual(raw_text)

    # 2. Translate sanitized Hindi/Hinglish to English for ChromaDB retrieval
    rag_query_text = normalize_for_rag(sanitized_text, get_groq_client())

    # 3. Query both Policy & Episodic collections in ChromaDB
    store = get_vector_store()
    policy_res = store.get_policies_collection().query(query_texts=[rag_query_text], n_results=3)
    episodic_res = store.get_episodic_collection().query(query_texts=[rag_query_text], n_results=2)

    policy_docs = (policy_res.get("documents") or [[]])[0]
    policy_dists = (policy_res.get("distances") or [[]])[0]

    episodic_docs = (episodic_res.get("documents") or [[]])[0]
    episodic_dists = (episodic_res.get("distances") or [[]])[0]

    best_policy_conf = _distance_to_confidence(policy_dists[0]) if policy_dists else 0.0
    best_episodic_conf = _distance_to_confidence(episodic_dists[0]) if episodic_dists else 0.0
    confidence_score = max(best_policy_conf, best_episodic_conf)

    context_docs = []
    if best_episodic_conf >= best_policy_conf and episodic_docs:
        context_docs.extend(episodic_docs)
    context_docs.extend(policy_docs)

    # 4. Generate grounded reply/draft using only sanitized_text
    reply_text = _generate_support_reply(sanitized_text, context_docs)

    # 5. Confidence gating (< 80% routes to human-in-the-loop agent workbench)
    ticket_status = "AUTO_RESOLVED" if confidence_score >= CONFIDENCE_THRESHOLD else "PENDING_AGENT"

    ticket = Ticket.objects.create(
        customer_id=customer_id,
        raw_text=raw_text,
        sanitized_text=sanitized_text,
        status=ticket_status,
        confidence_score=confidence_score,
    )

    ResolutionLog.objects.create(
        ticket=ticket,
        draft_text=reply_text,
        final_text=reply_text if ticket_status == "AUTO_RESOLVED" else "",
        agent_id="resolveai_auto" if ticket_status == "AUTO_RESOLVED" else None,
        resolved_at=timezone.now() if ticket_status == "AUTO_RESOLVED" else None,
    )

    return Response(
        {
            "id": str(ticket.id),
            "customer_id": ticket.customer_id,
            "sanitized_text": ticket.sanitized_text,
            "rag_query_text": rag_query_text,
            "status": ticket.status,
            "confidence_score": ticket.confidence_score,
            "reply": reply_text,
            "escalated": ticket_status == "PENDING_AGENT",
        },
        status=status.HTTP_201_CREATED,
    )


create_ticket.throttle_scope = "chat_create"


# ------------------------------------------------------------------
# 2. Protected Agent Queue Endpoint (Agent / Admin role only)
# ------------------------------------------------------------------
@api_view(["GET"])
@permission_classes([IsAuthenticated, IsSupportAgent])
def list_agent_tickets(request):
    pending = (
        Ticket.objects.filter(status="PENDING_AGENT")
        .select_related("resolution_log")
        .order_by("-created_at")
    )

    tickets_data = []
    for t in pending:
        log = getattr(t, "resolution_log", None)
        tickets_data.append(
            {
                "id": str(t.id),
                "customer_id": t.customer_id,
                "raw_text": t.raw_text,
                "sanitized_text": t.sanitized_text,
                "status": t.status,
                "confidence_score": t.confidence_score,
                "created_at": t.created_at.isoformat(),
                "updated_at": t.updated_at.isoformat(),
                "resolution_log": (
                    {
                        "id": str(log.id),
                        "draft_text": log.draft_text,
                        "final_text": log.final_text,
                        "agent_id": log.agent_id,
                        "resolved_at": log.resolved_at.isoformat() if log.resolved_at else None,
                    }
                    if log
                    else None
                ),
            }
        )

    return Response({"tickets": tickets_data}, status=status.HTTP_200_OK)


# ------------------------------------------------------------------
# 3. Protected Resolution Endpoint (Agent / Admin + Rate Limited)
# ------------------------------------------------------------------
@api_view(["POST"])
@permission_classes([IsAuthenticated, IsSupportAgent])
@throttle_classes([ScopedRateThrottle])
def resolve_ticket(request, ticket_id):
    final_text = (request.data.get("final_text") or "").strip()
    if not final_text:
        return Response(
            {"error": "final_text is required."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        ticket = Ticket.objects.get(id=ticket_id)
    except Ticket.DoesNotExist:
        return Response(
            {"error": "Ticket not found."},
            status=status.HTTP_404_NOT_FOUND,
        )

    agent_id = request.user.username

    start_time = time.perf_counter()

    ResolutionLog.objects.update_or_create(
        ticket=ticket,
        defaults={
            "final_text": final_text,
            "agent_id": agent_id,
            "resolved_at": timezone.now(),
        },
    )
    ticket.status = "RESOLVED_BY_AGENT"
    ticket.save(update_fields=["status", "updated_at"])

    normalized_query = normalize_for_rag(ticket.sanitized_text, get_groq_client())
    store = get_vector_store()
    store.get_episodic_collection().upsert(
        ids=[f"ticket_{ticket.id}"],
        documents=[f"Customer Question: {normalized_query}\nVerified Answer: {final_text}"],
        metadatas=[{"ticket_id": str(ticket.id), "agent_id": agent_id}],
    )

    latency_ms = round((time.perf_counter() - start_time) * 1000, 2)

    return Response(
        {
            "status": "resolved",
            "ticket_id": str(ticket.id),
            "agent_id": agent_id,
            "latency_ms": latency_ms,
            "sub_100ms_target_met": latency_ms < 100,
        },
        status=status.HTTP_200_OK,
    )


resolve_ticket.throttle_scope = "agent_resolve"