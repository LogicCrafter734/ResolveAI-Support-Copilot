import time
from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status

from .models import Ticket, ResolutionLog
from .serializers import TicketDetailSerializer
from .ml_engine.pii_sanitizer import get_sanitizer
from .ml_engine.generator import get_rag_generator
from .ml_engine.confidence import get_confidence_evaluator
from .ml_engine.vector_store import get_vector_store


class TicketCreateAPIView(APIView):
    """
    POST /api/tickets/create/
    Orchestrates PII redaction, multilingual RAG retrieval/generation,
    confidence gating (< 0.80 escalates), and database persistence.
    """

    def post(self, request):
        raw_query = request.data.get("query", "").strip()
        customer_id = request.data.get("customer_id", "anonymous").strip()
        language = request.data.get("language", "en").strip().lower()

        if language not in {"en", "hi", "hinglish"}:
            language = "en"

        if not raw_query:
            return Response(
                {"error": "Field 'query' is required and cannot be empty."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # 1. Upstream PII Sanitization (using your Hybrid PIISanitizer)
        sanitizer = get_sanitizer()
        sanitization_result = sanitizer.sanitize(raw_query)
        sanitized_query = str(sanitization_result["sanitized_text"])

        # 2. Multilingual RAG Retrieval + Llama-3 Generation
        generator = get_rag_generator()
        rag_result = generator.generate_response(sanitized_query, language=language)
        draft_response = rag_result["generated_text"]
        retrieved_context = rag_result["retrieved_context"]

        # 3. Confidence & Grounding Evaluation
        evaluator = get_confidence_evaluator()
        eval_result = evaluator.evaluate(
            sanitized_query=sanitized_query,
            generated_text=draft_response,
            retrieved_context=retrieved_context,
            language=language,
        )

        confidence_score = eval_result["confidence_score"]
        escalated = eval_result["escalate"]

        # 4. Determine Ticket Status & Customer-Facing Message
        if escalated:
            ticket_status = "PENDING_AGENT"
            escalation_notices = {
                "en": "Your inquiry has been forwarded to a customer support specialist for verification.",
                "hi": "आपकी क्वेरी सत्यापन के लिए ग्राहक सहायता विशेषज्ञ को भेज दी गई है।",
                "hinglish": "Aapki query verification ke liye customer support specialist ko forward kar di gayi hai.",
            }
            customer_facing_response = escalation_notices.get(language, escalation_notices["en"])
        else:
            ticket_status = "AUTO_RESOLVED"
            customer_facing_response = draft_response

        # 5. Persist Ticket & ResolutionLog
        with transaction.atomic():
            ticket = Ticket.objects.create(
                customer_id=customer_id,
                raw_text=raw_query,
                sanitized_text=sanitized_query,
                status=ticket_status,
                confidence_score=confidence_score,
            )

            ResolutionLog.objects.create(
                ticket=ticket,
                draft_text=draft_response,
                final_text="" if escalated else draft_response,
            )

        return Response(
            {
                "ticket_id": str(ticket.id),
                "customer_id": ticket.customer_id,
                "sanitized_query": sanitized_query,
                "response": customer_facing_response,
                "draft_response": draft_response,
                "status": ticket_status,
                "confidence_score": confidence_score,
                "escalated": escalated,
                "language": language,
            },
            status=status.HTTP_201_CREATED,
        )


class AgentQueueAPIView(APIView):
    """
    GET /api/agent/tickets/
    Lists all escalated tickets awaiting human specialist review.
    """

    def get(self, request):
        pending_tickets = Ticket.objects.filter(status="PENDING_AGENT").order_by("-created_at")
        serializer = TicketDetailSerializer(pending_tickets, many=True)
        return Response(
            {
                "count": pending_tickets.count(),
                "tickets": serializer.data,
            },
            status=status.HTTP_200_OK,
        )


class AgentResolveAPIView(APIView):
    """
    POST /api/agent/tickets/<uuid:ticket_id>/resolve/
    Saves the agent-approved resolution and executes the real-time Fast Loop
    by indexing (Inquiry + Verified Resolution) into ChromaDB episodic_memory.
    """

    def post(self, request, ticket_id):
        start_time = time.perf_counter()
        ticket = get_object_or_404(Ticket, id=ticket_id)

        final_text = request.data.get("final_text", "").strip()
        agent_id = request.data.get("agent_id", "agent_default").strip()

        if not final_text:
            return Response(
                {"error": "Field 'final_text' is required to resolve the ticket."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            ticket.status = "RESOLVED_BY_AGENT"
            ticket.save(update_fields=["status", "updated_at"])

            resolution_log, _ = ResolutionLog.objects.get_or_create(ticket=ticket)
            resolution_log.final_text = final_text
            resolution_log.agent_id = agent_id
            resolution_log.save()

            # Fast Loop: Index both sanitized inquiry and verified solution for high semantic recall
            episodic_coll = get_vector_store().get_episodic_collection()
            doc_id = f"res_{ticket.id}"
            indexed_document = (
                f"Inquiry: {ticket.sanitized_text}\n"
                f"Verified Resolution: {final_text}"
            )

            episodic_coll.upsert(
                ids=[doc_id],
                documents=[indexed_document],
                metadatas=[
                    {
                        "ticket_id": str(ticket.id),
                        "query": ticket.sanitized_text,
                        "agent_id": agent_id,
                    }
                ],
            )

        latency_ms = round((time.perf_counter() - start_time) * 1000, 2)

        return Response(
            {
                "message": "Ticket resolved and indexed into episodic memory.",
                "ticket_id": str(ticket.id),
                "status": ticket.status,
                "indexed_doc_id": doc_id,
                "latency_ms": latency_ms,
                "sub_100ms_target_met": latency_ms < 100.0,
            },
            status=status.HTTP_200_OK,
        )


class CustomerHistoryAPIView(APIView):
    """
    GET /api/tickets/history/<str:customer_id>/
    Returns all support tickets and resolutions belonging to a specific customer.
    """

    def get(self, request, customer_id):
        tickets = Ticket.objects.filter(customer_id=customer_id).order_by("-created_at")
        serializer = TicketDetailSerializer(tickets, many=True)
        return Response(
            {
                "customer_id": customer_id,
                "count": tickets.count(),
                "tickets": serializer.data,
            },
            status=status.HTTP_200_OK,
        )