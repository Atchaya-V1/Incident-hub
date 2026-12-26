from django.shortcuts import get_object_or_404
from rest_framework import generics, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import Service, ServiceCheck
from .permissions import HasInternalMonitoringPermission, IsServiceOwner
from .serializers import (
    ServiceCheckCreateSerializer,
    ServiceCheckSerializer,
    ServiceSerializer,
    ServiceStatsSerializer,
)
from .services import (
    calculate_service_stats,
    pause_service,
    record_service_check,
    resume_service,
)


class ServiceViewSet(viewsets.ModelViewSet):
    """CRUD and monitoring management endpoints for user-owned services."""

    serializer_class = ServiceSerializer
    permission_classes = [permissions.IsAuthenticated, IsServiceOwner]
    search_fields = ["name", "description", "endpoint"]
    ordering_fields = ["id", "name", "status", "created_at", "last_checked_at"]

    def get_queryset(self):
        qs = Service.objects.filter(owner=self.request.user)
        status_param = self.request.query_params.get("status")
        if status_param:
            qs = qs.filter(status=status_param)
        is_active_param = self.request.query_params.get("is_active")
        if is_active_param is not None:
            if is_active_param.lower() in {"true", "1"}:
                qs = qs.filter(is_active=True)
            elif is_active_param.lower() in {"false", "0"}:
                qs = qs.filter(is_active=False)
        return qs

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)

    @action(detail=True, methods=["post"])
    def pause(self, request, pk=None):
        service = pause_service(self.get_object())
        return Response(self.get_serializer(service).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=["post"])
    def resume(self, request, pk=None):
        service = resume_service(self.get_object())
        return Response(self.get_serializer(service).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=["get"])
    def checks(self, request, pk=None):
        service = self.get_object()
        qs = ServiceCheck.objects.filter(service=service).order_by("-checked_at")
        page = self.paginate_queryset(qs)
        if page is not None:
            serializer = ServiceCheckSerializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        serializer = ServiceCheckSerializer(qs, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    @action(detail=True, methods=["get"])
    def stats(self, request, pk=None):
        service = self.get_object()
        stats_data = calculate_service_stats(service)
        serializer = ServiceStatsSerializer(stats_data)
        return Response(serializer.data, status=status.HTTP_200_OK)


class InternalServiceCheckCreateView(generics.CreateAPIView):
    """Internal endpoint for authorized monitoring workers to record a ServiceCheck."""

    permission_classes = [HasInternalMonitoringPermission]
    serializer_class = ServiceCheckCreateSerializer

    def create(self, request, *args, **kwargs):
        service = get_object_or_404(Service, pk=kwargs["pk"])
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        check = record_service_check(
            service,
            is_successful=serializer.validated_data["is_successful"],
            response_time_ms=serializer.validated_data.get("response_time_ms"),
            http_status_code=serializer.validated_data.get("http_status_code"),
            error_message=serializer.validated_data.get("error_message", ""),
            checked_at=serializer.validated_data.get("checked_at"),
        )
        output = ServiceCheckSerializer(check)
        return Response(output.data, status=status.HTTP_201_CREATED)

