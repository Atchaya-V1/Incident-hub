from django.contrib import admin
from .models import Service, ServiceCheck


@admin.register(Service)
class ServiceAdmin(admin.ModelAdmin):
    list_display = ("name", "owner", "status", "response_time_threshold", "check_interval_seconds", "is_active")
    list_filter = ("status", "is_active")
    search_fields = ("name", "endpoint")


@admin.register(ServiceCheck)
class ServiceCheckAdmin(admin.ModelAdmin):
    list_display = ("service", "is_successful", "http_status_code", "response_time_ms", "checked_at")
    list_filter = ("is_successful",)
    search_fields = ("service__name", "error_message")