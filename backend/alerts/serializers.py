from rest_framework import serializers

from services.serializers import ServiceSummarySerializer
from .models import Alert


class AlertSummarySerializer(serializers.ModelSerializer):
    service_name = serializers.CharField(source="service.name", read_only=True)

    class Meta:
        model = Alert
        fields = (
            "id",
            "service",
            "service_name",
            "title",
            "severity",
            "status",
            "triggered_at",
            "resolved_at",
        )
        read_only_fields = fields


class AlertSerializer(serializers.ModelSerializer):
    service_detail = ServiceSummarySerializer(source="service", read_only=True)

    class Meta:
        model = Alert
        fields = (
            "id",
            "service",
            "service_detail",
            "title",
            "description",
            "severity",
            "status",
            "triggered_at",
            "resolved_at",
        )
        read_only_fields = fields
