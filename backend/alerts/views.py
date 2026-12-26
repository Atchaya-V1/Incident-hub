from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import Alert
from .serializers import AlertSerializer
from .services import acknowledge_alert, resolve_alert


class AlertViewSet(viewsets.ReadOnlyModelViewSet):
    """Read and lifecycle actions for alerts belonging to user-owned services."""

    serializer_class = AlertSerializer
    permission_classes = [permissions.IsAuthenticated]
    search_fields = ["title", "description", "service__name"]
    ordering_fields = ["triggered_at", "severity", "status", "resolved_at"]

    def get_queryset(self):
        qs = (
            Alert.objects.filter(service__owner=self.request.user)
            .select_related("service")
            .order_by("-triggered_at")
        )
        status_param = self.request.query_params.get("status")
        if status_param:
            qs = qs.filter(status=status_param)
        severity_param = self.request.query_params.get("severity")
        if severity_param:
            qs = qs.filter(severity=severity_param)
        service_param = self.request.query_params.get("service")
        if service_param:
            qs = qs.filter(service_id=service_param)
        return qs

    @action(detail=True, methods=["post"])
    def acknowledge(self, request, pk=None):
        alert = acknowledge_alert(self.get_object())
        return Response(self.get_serializer(alert).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=["post"])
    def resolve(self, request, pk=None):
        alert = resolve_alert(self.get_object())
        return Response(self.get_serializer(alert).data, status=status.HTTP_200_OK)
