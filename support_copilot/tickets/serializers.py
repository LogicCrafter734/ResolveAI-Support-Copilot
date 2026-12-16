from rest_framework import serializers
from .models import Ticket, ResolutionLog


class ResolutionLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = ResolutionLog
        fields = ['id', 'draft_text', 'final_text', 'agent_id', 'resolved_at']


class TicketDetailSerializer(serializers.ModelSerializer):
    resolution_log = ResolutionLogSerializer(read_only=True)

    class Meta:
        model = Ticket
        fields = [
            'id',
            'customer_id',
            'raw_text',
            'sanitized_text',
            'status',
            'confidence_score',
            'created_at',
            'updated_at',
            'resolution_log'
        ]
        read_only_fields = [
            'id',
            'sanitized_text',
            'status',
            'confidence_score',
            'created_at',
            'updated_at'
        ]


class TicketCreateSerializer(serializers.Serializer):
    customer_id = serializers.CharField(max_length=128, required=True)
    query = serializers.CharField(required=True, allow_blank=False)


class AgentResolveSerializer(serializers.Serializer):
    agent_id = serializers.CharField(max_length=128, required=True)
    final_text = serializers.CharField(required=True, allow_blank=False)