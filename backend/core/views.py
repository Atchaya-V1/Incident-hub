from django.db.models import Count, Q
from drf_spectacular.utils import extend_schema
from rest_framework import permissions
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.views import APIView

from alerts.models import Alert
from alerts.serializers import AlertSummarySerializer
from incidents.models import Incident
from incidents.serializers import IncidentListSerializer
from services.models import Service, ServiceCheck
from services.serializers import ServiceSummarySerializer


@extend_schema(responses={200: dict})
@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def health_check(request):
    return Response(
        {
            "status": "healthy",
            "message": "IncidentHub backend is running",
        }
    )


class DashboardView(APIView):
    """Summary dashboard metrics and recent records for the authenticated user."""

    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(responses={200: dict})
    def get(self, request):
        user = request.user

        service_counts = Service.objects.filter(owner=user).aggregate(
            total=Count("id"),
            healthy=Count("id", filter=Q(status=Service.Status.HEALTHY, is_active=True)),
            degraded=Count("id", filter=Q(status=Service.Status.DEGRADED, is_active=True)),
            down=Count("id", filter=Q(status=Service.Status.DOWN, is_active=True)),
            paused=Count("id", filter=Q(is_active=False)),
        )

        alert_counts = Alert.objects.filter(service__owner=user).aggregate(
            total=Count("id"),
            firing=Count("id", filter=Q(status=Alert.Status.FIRING)),
            acknowledged=Count("id", filter=Q(status=Alert.Status.ACKNOWLEDGED)),
            resolved=Count("id", filter=Q(status=Alert.Status.RESOLVED)),
        )

        incident_counts = Incident.objects.filter(service__owner=user).aggregate(
            total=Count("id"),
            open=Count("id", filter=Q(status=Incident.Status.OPEN)),
            investigating=Count("id", filter=Q(status=Incident.Status.INVESTIGATING)),
            resolved=Count("id", filter=Q(status=Incident.Status.RESOLVED)),
        )

        check_counts = ServiceCheck.objects.filter(service__owner=user).aggregate(
            total=Count("id"),
            successful=Count("id", filter=Q(is_successful=True)),
        )
        total_checks = check_counts["total"] or 0
        successful_checks = check_counts["successful"] or 0
        failed_checks = total_checks - successful_checks
        overall_uptime = (
            round((successful_checks / total_checks) * 100, 2)
            if total_checks > 0
            else None
        )

        recent_incidents = (
            Incident.objects.filter(service__owner=user)
            .select_related("service", "assigned_to")
            .order_by("-created_at")[:5]
        )
        recent_alerts = (
            Alert.objects.filter(service__owner=user)
            .select_related("service")
            .order_by("-triggered_at")[:5]
        )
        service_health = Service.objects.filter(owner=user).order_by("-created_at")[:10]

        return Response(
            {
                "services": {
                    "total": service_counts["total"] or 0,
                    "healthy": service_counts["healthy"] or 0,
                    "degraded": service_counts["degraded"] or 0,
                    "down": service_counts["down"] or 0,
                    "paused": service_counts["paused"] or 0,
                },
                "alerts": {
                    "total": alert_counts["total"] or 0,
                    "firing": alert_counts["firing"] or 0,
                    "acknowledged": alert_counts["acknowledged"] or 0,
                    "resolved": alert_counts["resolved"] or 0,
                },
                "incidents": {
                    "total": incident_counts["total"] or 0,
                    "open": incident_counts["open"] or 0,
                    "investigating": incident_counts["investigating"] or 0,
                    "resolved": incident_counts["resolved"] or 0,
                },
                "checks": {
                    "total": total_checks,
                    "successful": successful_checks,
                    "failed": failed_checks,
                    "uptime_percentage": overall_uptime,
                },
                "recent_incidents": IncidentListSerializer(recent_incidents, many=True).data,
                "recent_alerts": AlertSummarySerializer(recent_alerts, many=True).data,
                "service_health": ServiceSummarySerializer(service_health, many=True).data,
            }
        )