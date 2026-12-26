import hmac

from django.conf import settings
from rest_framework import permissions


class IsServiceOwner(permissions.BasePermission):
    """Allow access only to the owner of the service."""

    def has_object_permission(self, request, view, obj):
        return obj.owner_id == request.user.id


class HasInternalMonitoringPermission(permissions.BasePermission):
    """
    Allow access only to internal monitoring workers presenting a valid
    X-Monitoring-Token header. Ordinary users cannot submit check results.
    """

    HEADER_NAME = "HTTP_X_MONITORING_TOKEN"

    def has_permission(self, request, view):
        expected = getattr(settings, "INTERNAL_MONITORING_TOKEN", "")
        provided = request.META.get(self.HEADER_NAME, "")
        if not expected or not provided:
            return False
        return hmac.compare_digest(str(provided), str(expected))
