from django.contrib import admin
from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from tickets.views import (
    ThrottledTokenObtainPairView,
    create_ticket,
    list_agent_tickets,
    resolve_ticket,
)

urlpatterns = [
    path("admin/", admin.site.urls),
    # Auth (JWT)
    path("api/token/", ThrottledTokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("api/token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    # Public customer endpoint
    path("api/tickets/create/", create_ticket, name="create_ticket"),
    # Protected agent endpoints
    path("api/agent/tickets/", list_agent_tickets, name="list_agent_tickets"),
    path("api/agent/tickets/<uuid:ticket_id>/resolve/", resolve_ticket, name="resolve_ticket"),
]