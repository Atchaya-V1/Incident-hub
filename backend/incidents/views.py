from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import Incident, IncidentActivity, IncidentComment
from .permissions import CanAssignIncident, IsIncidentServiceOwner
from .serializers import (
    IncidentActivitySerializer,
    IncidentAssignSerializer,
    IncidentCommentSerializer,
    IncidentListSerializer,
    IncidentSerializer,
)
from .services import (
    add_incident_comment,
    assign_incident,
    transition_incident_status,
)


class IncidentViewSet(viewsets.ModelViewSet):
    """CRUD and lifecycle endpoints for incidents on user-owned services."""

    permission_classes = [permissions.IsAuthenticated, IsIncidentServiceOwner]
    search_fields = ["title", "description", "service__name"]
    ordering_fields = ["created_at", "updated_at", "priority", "status"]
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_serializer_class(self):
        if self.action == "list":
            return IncidentListSerializer
        if self.action == "assign":
            return IncidentAssignSerializer
        if self.action == "comments":
            return IncidentCommentSerializer
        if self.action == "activities":
            return IncidentActivitySerializer
        return IncidentSerializer

    def get_queryset(self):
        qs = (
            Incident.objects.filter(service__owner=self.request.user)
            .select_related("service", "assigned_to")
            .prefetch_related("alerts", "alerts__service")
            .order_by("-created_at")
        )
        status_param = self.request.query_params.get("status")
        if status_param:
            qs = qs.filter(status=status_param)
        priority_param = self.request.query_params.get("priority")
        if priority_param:
            qs = qs.filter(priority=priority_param)
        service_param = self.request.query_params.get("service")
        if service_param:
            qs = qs.filter(service_id=service_param)
        return qs

    @action(detail=True, methods=["post"])
    def acknowledge(self, request, pk=None):
        incident = transition_incident_status(
            self.get_object(), Incident.Status.ACKNOWLEDGED, request.user
        )
        return Response(IncidentSerializer(incident).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=["post"])
    def investigate(self, request, pk=None):
        incident = transition_incident_status(
            self.get_object(), Incident.Status.INVESTIGATING, request.user
        )
        return Response(IncidentSerializer(incident).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=["post"])
    def resolve(self, request, pk=None):
        incident = transition_incident_status(
            self.get_object(), Incident.Status.RESOLVED, request.user
        )
        return Response(IncidentSerializer(incident).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=["post"])
    def close(self, request, pk=None):
        incident = transition_incident_status(
            self.get_object(), Incident.Status.CLOSED, request.user
        )
        return Response(IncidentSerializer(incident).data, status=status.HTTP_200_OK)

    @action(
        detail=True,
        methods=["post"],
        permission_classes=[
            permissions.IsAuthenticated,
            IsIncidentServiceOwner,
            CanAssignIncident,
        ],
    )
    def assign(self, request, pk=None):
        incident = self.get_object()
        serializer = IncidentAssignSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = assign_incident(
            incident,
            serializer.validated_data["assigned_to"],
            request.user,
        )
        return Response(IncidentSerializer(updated).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=["get", "post"])
    def comments(self, request, pk=None):
        incident = self.get_object()
        if request.method == "GET":
            qs = (
                IncidentComment.objects.filter(incident=incident)
                .select_related("author")
                .order_by("created_at")
            )
            page = self.paginate_queryset(qs)
            if page is not None:
                serializer = IncidentCommentSerializer(page, many=True)
                return self.get_paginated_response(serializer.data)
            serializer = IncidentCommentSerializer(qs, many=True)
            return Response(serializer.data, status=status.HTTP_200_OK)

        serializer = IncidentCommentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        comment = add_incident_comment(
            incident,
            request.user,
            serializer.validated_data["message"],
        )
        return Response(
            IncidentCommentSerializer(comment).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["get"])
    def activities(self, request, pk=None):
        incident = self.get_object()
        qs = (
            IncidentActivity.objects.filter(incident=incident)
            .select_related("actor")
            .order_by("-created_at")
        )
        page = self.paginate_queryset(qs)
        if page is not None:
            serializer = IncidentActivitySerializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        serializer = IncidentActivitySerializer(qs, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)
