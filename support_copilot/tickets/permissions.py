from rest_framework.permissions import BasePermission


class IsSupportAgent(BasePermission):
    """
    Allows access only to authenticated users in the 'Agent' group
    or Django staff/superusers (Admin role).
    """

    message = "Agent or Admin role required to access this resource."

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        return (
            user.is_staff
            or user.is_superuser
            or user.groups.filter(name="Agent").exists()
        )