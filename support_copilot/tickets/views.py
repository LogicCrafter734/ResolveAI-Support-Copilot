import time
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import Ticket, ResolutionLog
from .permissions import IsSupportAgent


class ThrottledTokenObtainPairView(TokenObtainPairView):
    """Rate-limited JWT login endpoint (5 requests/min per IP)."""

    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"


# ------------------------------------------------------------------
# 1. Public customer endpoint (rate-limited)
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

    # Keep your existing PII sanitization, ChromaDB lookup,
    # confidence gating (< 0.80), and Groq draft generation logic here.
    # Example placeholder return shape:
    # return Response({...}, status=status.HTTP_201_CREATED)
    return Response(
        {
            "customer_id": customer_id,
            "raw_text": raw_text,
            "detail": "Replace this body with your existing create_ticket RAG logic.",
        },
        status=status.HTTP_200_OK,
    )


create_ticket.throttle_scope = "chat_create"


# ------------------------------------------------------------------
# 2. Protected agent queue endpoint (Agent/Admin role only)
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
# 3. Protected ticket resolution endpoint (Agent/Admin + rate-limited)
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

    # Derive agent identity from the verified JWT token, never from request body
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

    # Keep your existing ChromaDB episodic memory upsert call here, e.g.:
    # episodic_collection.upsert(...)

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