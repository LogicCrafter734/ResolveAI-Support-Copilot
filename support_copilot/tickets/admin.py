from django.contrib import admin
from .models import Ticket, ResolutionLog


@admin.register(Ticket)
class TicketAdmin(admin.ModelAdmin):
    list_display = ('id', 'customer_id', 'status', 'confidence_score', 'created_at')
    list_filter = ('status', 'created_at')
    search_fields = ('id', 'customer_id', 'sanitized_text')


@admin.register(ResolutionLog)
class ResolutionLogAdmin(admin.ModelAdmin):
    list_display = ('id', 'ticket', 'agent_id', 'resolved_at')
    search_fields = ('agent_id', 'ticket__id')