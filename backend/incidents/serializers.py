from django.contrib.auth import get_user_model
from rest_framework import serializers

from alerts.models import Alert
from alerts.serializers import AlertSummarySerializer
from services.models import Service
from services.serializers import ServiceSummarySerializer
from .models import Incident, IncidentActivity, IncidentComment
from .services import create_incident, update_incident_details

User = get_user_model()


class UserSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ("id", "username", "email", "role")
        read_only_fields = fields


class IncidentCommentSerializer(serializers.ModelSerializer):
    author_detail = UserSummarySerializer(source="author", read_only=True)

    class Meta:
        model = IncidentComment
        fields = ("id", "incident", "author", "author_detail", "message", "created_at")
        read_only_fields = ("id", "incident", "author", "author_detail", "created_at")

    def validate_message(self, value):
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Comment message cannot be blank.")
        return cleaned


class IncidentActivitySerializer(serializers.ModelSerializer):
    actor_detail = UserSummarySerializer(source="actor", read_only=True)

    class Meta:
        model = IncidentActivity
        fields = ("id", "incident", "actor", "actor_detail", "action", "description", "created_at")
        read_only_fields = fields


class IncidentListSerializer(serializers.ModelSerializer):
    service_detail = ServiceSummarySerializer(source="service", read_only=True)
    assigned_to_detail = UserSummarySerializer(source="assigned_to", read_only=True)

    class Meta:
        model = Incident
        fields = (
            "id",
            "title",
            "status",
            "priority",
            "service",
            "service_detail",
            "assigned_to",
            "assigned_to_detail",
            "created_at",
            "updated_at",
            "resolved_at",
        )
        read_only_fields = fields


class IncidentSerializer(serializers.ModelSerializer):
    service_detail = ServiceSummarySerializer(source="service", read_only=True)
    alerts_detail = AlertSummarySerializer(source="alerts", many=True, read_only=True)
    assigned_to_detail = UserSummarySerializer(source="assigned_to", read_only=True)
    alerts = serializers.PrimaryKeyRelatedField(
        many=True,
        queryset=Alert.objects.all(),
        required=False,
    )

    class Meta:
        model = Incident
        fields = (
            "id",
            "title",
            "description",
            "status",
            "priority",
            "service",
            "service_detail",
            "alerts",
            "alerts_detail",
            "assigned_to",
            "assigned_to_detail",
            "created_at",
            "updated_at",
            "resolved_at",
        )
        read_only_fields = ("id", "created_at", "updated_at", "resolved_at")

    def validate_service(self, value: Service):
        request = self.context.get("request")
        if request and value.owner_id != request.user.id:
            raise serializers.ValidationError("You do not own this service.")
        return value

    def validate(self, attrs):
        request = self.context.get("request")
        service = attrs.get("service") or (self.instance.service if self.instance else None)
        alerts = attrs.get("alerts")
        if alerts and service:
            for alert in alerts:
                if alert.service_id != service.id:
                    raise serializers.ValidationError(
                        {"alerts": f"Alert {alert.id} does not belong to the selected service."}
                    )
                if request and alert.service.owner_id != request.user.id:
                    raise serializers.ValidationError(
                        {"alerts": f"You do not have access to alert {alert.id}."}
                    )
        return attrs

    def create(self, validated_data):
        request = self.context["request"]
        return create_incident(
            actor=request.user,
            title=validated_data["title"],
            service=validated_data["service"],
            description=validated_data.get("description", ""),
            priority=validated_data.get("priority", Incident.Priority.MEDIUM),
            alerts=validated_data.get("alerts"),
            assigned_to=validated_data.get("assigned_to"),
        )

    def update(self, instance, validated_data):
        request = self.context["request"]
        validated_data.pop("service", None)
        return update_incident_details(instance, validated_data, request.user)


class IncidentAssignSerializer(serializers.Serializer):
    assigned_to = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.all(),
        required=True,
    )
