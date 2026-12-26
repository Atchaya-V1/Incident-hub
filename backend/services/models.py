
from django.conf import settings
from django.core.validators import MinValueValidator, URLValidator
from django.db import models
from django.utils import timezone


class Service(models.Model):

    class Status(models.TextChoices):
        HEALTHY = "HEALTHY", "Healthy"
        DEGRADED = "DEGRADED", "Degraded"
        DOWN = "DOWN", "Down"

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="services",
        null=True,
        blank=True,
    )

    name = models.CharField(max_length=150)
    description = models.TextField(blank=True)

    endpoint = models.URLField(
        validators=[URLValidator(schemes=["http", "https"])],
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.HEALTHY,
    )

    response_time_threshold = models.PositiveIntegerField(
        default=1000,
        validators=[MinValueValidator(1)],
    )
    check_interval_seconds = models.PositiveIntegerField(
        default=300,
        validators=[MinValueValidator(60)],
    )

    is_active = models.BooleanField(default=True)
    last_checked_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.name


class ServiceCheck(models.Model):

    service = models.ForeignKey(
        Service,
        on_delete=models.CASCADE,
        related_name="checks",
    )
    is_successful = models.BooleanField()
    response_time_ms = models.IntegerField(null=True, blank=True)
    http_status_code = models.IntegerField(null=True, blank=True)
    error_message = models.TextField(blank=True)
    checked_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["-checked_at"]
        indexes = [
            models.Index(fields=["service", "-checked_at"]),
            models.Index(fields=["checked_at"]),
        ]

    def __str__(self):
        state = "OK" if self.is_successful else "FAIL"
        return f"{self.service.name} [{state}] @ {self.checked_at}"
