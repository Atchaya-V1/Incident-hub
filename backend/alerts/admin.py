from django.contrib import admin
from .models import Alert


@admin.register(Alert)
class AlertAdmin(admin.ModelAdmin):
    list_display = ("title", "service", "severity", "status", "triggered_at")
    list_filter = ("severity", "status")
    search_fields = ("title", "description")