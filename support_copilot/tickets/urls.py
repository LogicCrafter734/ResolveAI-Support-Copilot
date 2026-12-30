from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from .views import (
    ThrottledTokenObtainPairView,
    create_ticket,
    list_agent_tickets,
    resolve_ticket,
)

urlpatterns = [
    # Auth (JWT) -> resolves to /api/token/ and /api/token/refresh/
    path("token/", ThrottledTokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),

    # Public customer endpoint -> /api/tickets/create/
    path("tickets/create/", create_ticket, name="create_ticket"),

    # Protected agent endpoints -> /api/agent/tickets/
    path("agent/tickets/", list_agent_tickets, name="list_agent_tickets"),
    path("agent/tickets/<uuid:ticket_id>/resolve/", resolve_ticket, name="resolve_ticket"),
]