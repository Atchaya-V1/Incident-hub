from drf_spectacular.utils import extend_schema
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsAdminRole
from services.permissions import HasInternalMonitoringPermission
from .health import get_monitoring_health


class MonitoringHealthView(APIView):
    """Internal operational health endpoint for Redis, scheduler, and RQ workers."""

    permission_classes = [HasInternalMonitoringPermission | IsAdminRole]

    @extend_schema(responses={200: dict, 503: dict})
    def get(self, request):
        payload, http_status = get_monitoring_health()
        return Response(payload, status=http_status)
