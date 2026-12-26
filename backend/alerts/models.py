
from django.db import models


class Alert(models.Model):

    class Status(models.TextChoices):
        FIRING = "FIRING", "Firing"
        ACKNOWLEDGED = "ACKNOWLEDGED", "Acknowledged"
        RESOLVED = "RESOLVED", "Resolved"

    class Severity(models.TextChoices):
        LOW = "LOW", "Low"
        MEDIUM = "MEDIUM", "Medium"
        HIGH = "HIGH", "High"
        CRITICAL = "CRITICAL", "Critical"

    service = models.ForeignKey(
        "services.Service",
        on_delete=models.CASCADE,
        related_name="alerts"
    )

    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)

    severity = models.CharField(
        max_length=20,
        choices=Severity.choices,
        default=Severity.MEDIUM
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.FIRING
    )

    triggered_at = models.DateTimeField(auto_now_add=True)
    resolved_at = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return f"{self.title} - {self.status}"
