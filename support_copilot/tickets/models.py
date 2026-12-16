import uuid
from django.db import models


class Ticket(models.Model):
    """
    Core customer support ticket entity capturing intake state,
    PII sanitization status, and model confidence scores.
    """
    STATUS_CHOICES = [
        ('AUTO_RESOLVED', 'Auto Resolved'),
        ('PENDING_AGENT', 'Pending Agent Review'),
        ('RESOLVED_BY_AGENT', 'Resolved by Agent'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    customer_id = models.CharField(
        max_length=128,
        help_text="Unique customer session or user identifier"
    )
    raw_text = models.TextField(
        help_text="Original inbound customer query before PII sanitization"
    )
    sanitized_text = models.TextField(
        help_text="Query after deterministic regex and spaCy NER redaction"
    )
    status = models.CharField(
        max_length=30,
        choices=STATUS_CHOICES,
        default='PENDING_AGENT',
        db_index=True
    )
    confidence_score = models.FloatField(
        default=0.0,
        help_text="Evaluated gating confidence metric (0.0 to 1.0)"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"Ticket {self.id} | Status: {self.status} | Conf: {self.confidence_score:.2f}"


class ResolutionLog(models.Model):
    """
    Audit and provenance record capturing copilot suggestions versus
    final human agent edits before dispatch and episodic memory ingestion.
    """
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    ticket = models.OneToOneField(
        Ticket,
        on_delete=models.CASCADE,
        related_name='resolution_log'
    )
    draft_text = models.TextField(
        help_text="Initial response candidate produced by RAG generator"
    )
    final_text = models.TextField(
        help_text="Final response approved by human agent or auto-dispatched"
    )
    agent_id = models.CharField(
        max_length=128,
        blank=True,
        null=True,
        help_text="ID of human agent who reviewed/edited the response (null if AUTO_RESOLVED)"
    )
    resolved_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-resolved_at']

    def __str__(self):
        return f"Resolution for Ticket {self.ticket.id} by Agent: {self.agent_id or 'AUTONOMOUS'}"