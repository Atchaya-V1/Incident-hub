from django.contrib.auth import get_user_model
from rest_framework import generics, permissions, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from incidents.models import Incident
from incidents.serializers import IncidentListSerializer
from .permissions import CanViewTeam
from .serializers import RegisterSerializer, TeamMemberSerializer, UserProfileSerializer

User = get_user_model()


class RegisterView(generics.CreateAPIView):
    """Register a new user account."""

    queryset = User.objects.all()
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]


class LoginView(TokenObtainPairView):
    """Obtain JWT access and refresh token pair."""

    permission_classes = [permissions.AllowAny]


class RefreshTokenView(TokenRefreshView):
    """Refresh a JWT access token."""

    permission_classes = [permissions.AllowAny]


class MeView(generics.RetrieveUpdateAPIView):
    """Retrieve or update the authenticated user's profile."""

    serializer_class = UserProfileSerializer
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ["get", "patch", "head", "options"]

    def get_object(self):
        return self.request.user


class TeamViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Read-only endpoints for authorized team members.

    Note: In v1 without a multi-tenant Workspace/Organization model, team
    endpoints expose active platform users to authorized roles (ADMIN, MANAGER,
    ENGINEER), while member incidents remain scoped to services owned by the
    requesting user.
    """

    serializer_class = TeamMemberSerializer
    permission_classes = [permissions.IsAuthenticated, CanViewTeam]
    search_fields = ["username", "email", "first_name", "last_name"]
    ordering_fields = ["id", "username", "role", "date_joined"]

    def get_queryset(self):
        qs = User.objects.filter(is_active=True).order_by("id")
        role = self.request.query_params.get("role")
        if role:
            qs = qs.filter(role=role)
        return qs

    @action(detail=True, methods=["get"], url_path="incidents")
    def incidents(self, request, pk=None):
        member = self.get_object()
        qs = (
            Incident.objects.filter(
                assigned_to=member,
                service__owner=request.user,
            )
            .select_related("service", "assigned_to")
            .order_by("-created_at")
        )
        page = self.paginate_queryset(qs)
        if page is not None:
            serializer = IncidentListSerializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        serializer = IncidentListSerializer(qs, many=True)
        return Response(serializer.data)
