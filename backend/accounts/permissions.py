from rest_framework import permissions

from .models import User


class IsAdminRole(permissions.BasePermission):
    """Allow access only to users with the ADMIN role or superusers."""

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and (user.is_superuser or user.role == User.Role.ADMIN)
        )


class IsAdminOrManager(permissions.BasePermission):
    """Allow access only to ADMIN or MANAGER users."""

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and (
                user.is_superuser
                or user.role in {User.Role.ADMIN, User.Role.MANAGER}
            )
        )


class CanViewTeam(permissions.BasePermission):
    """Allow team read access to ADMIN, MANAGER, and ENGINEER roles."""

    ALLOWED_ROLES = {User.Role.ADMIN, User.Role.MANAGER, User.Role.ENGINEER}

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and (user.is_superuser or user.role in self.ALLOWED_ROLES)
        )
