from django.core.validators import URLValidator
from rest_framework import serializers

from .models import Service, ServiceCheck


class ServiceSerializer(serializers.ModelSerializer):
    owner = serializers.PrimaryKeyRelatedField(read_only=True)
    name = serializers.CharField(max_length=150, required=True, allow_blank=False)
    endpoint = serializers.URLField(
        required=True,
        allow_blank=False,
        validators=[URLValidator(schemes=["http", "https"])],
    )
    response_time_threshold = serializers.IntegerField(default=1000, min_value=1)
    check_interval_seconds = serializers.IntegerField(default=300, min_value=60)

    class Meta:
        model = Service
        fields = (
            "id",
            "owner",
            "name",
            "description",
            "endpoint",
            "status",
            "response_time_threshold",
            "check_interval_seconds",
            "is_active",
            "last_checked_at",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "id",
            "owner",
            "status",
            "last_checked_at",
            "created_at",
            "updated_at",
        )

    def validate_name(self, value):
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Service name cannot be blank.")
        return cleaned


class ServiceSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = Service
        fields = ("id", "name", "endpoint", "status", "is_active", "last_checked_at")
        read_only_fields = fields


class ServiceCheckSerializer(serializers.ModelSerializer):
    class Meta:
        model = ServiceCheck
        fields = (
            "id",
            "service",
            "is_successful",
            "response_time_ms",
            "http_status_code",
            "error_message",
            "checked_at",
        )
        read_only_fields = fields


class ServiceCheckCreateSerializer(serializers.Serializer):
    is_successful = serializers.BooleanField(required=True)
    response_time_ms = serializers.IntegerField(
        required=False,
        allow_null=True,
        min_value=0,
    )
    http_status_code = serializers.IntegerField(
        required=False,
        allow_null=True,
        min_value=100,
        max_value=599,
    )
    error_message = serializers.CharField(
        required=False,
        allow_blank=True,
        default="",
    )
    checked_at = serializers.DateTimeField(required=False, allow_null=True)


class ServiceStatsSerializer(serializers.Serializer):
    uptime_percentage = serializers.FloatField(allow_null=True)
    total_checks = serializers.IntegerField()
    successful_checks = serializers.IntegerField()
    failed_checks = serializers.IntegerField()
    average_response_time_ms = serializers.FloatField(allow_null=True)
    latest_response_time_ms = serializers.IntegerField(allow_null=True)
    last_checked_at = serializers.DateTimeField(allow_null=True)
    current_status = serializers.ChoiceField(choices=Service.Status.choices)
