from django.contrib import admin
from .models import Incident, IncidentComment, IncidentActivity


@admin.register(Incident)
class IncidentAdmin(admin.ModelAdmin):
    list_display = ("id", "title", "priority", "status", "service", "assigned_to")
    list_filter = ("priority", "status")
    search_fields = ("title", "description")


@admin.register(IncidentComment)
class IncidentCommentAdmin(admin.ModelAdmin):
    list_display = ("incident", "author", "created_at")
    search_fields = ("message",)


@admin.register(IncidentActivity)
class IncidentActivityAdmin(admin.ModelAdmin):
    list_display = ("incident", "actor", "action", "created_at")
    list_filter = ("action",)