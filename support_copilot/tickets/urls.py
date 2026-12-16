from django.urls import path
from .views import (
    TicketCreateAPIView,
    AgentQueueAPIView,
    AgentResolveAPIView
)

urlpatterns = [
    path('tickets/create/', TicketCreateAPIView.as_view(), name='ticket-create'),
    path('agent/tickets/', AgentQueueAPIView.as_view(), name='agent-queue'),
    path('agent/tickets/<uuid:ticket_id>/resolve/', AgentResolveAPIView.as_view(), name='agent-resolve'),
]