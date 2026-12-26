from rest_framework import permissions

from accounts.models import User


class IsIncidentServiceOwner(permissions.BasePermission):
    """Allow access only to the owner of the incident's service."""

    def has_object_permission(self, request, view, obj):
        return obj.service.owner_id == request.user.id


class CanAssignIncident(permissions.BasePermission):
    """Allow incident assignment only to authorized non-viewer roles."""

    ALLOWED_ROLES = {User.Role.ADMIN, User.Role.MANAGER, User.Role.ENGINEER}

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and (user.is_superuser or user.role in self.ALLOWED_ROLES)
        )
