from django.utils import timezone
from rest_framework.exceptions import ValidationError

from .models import Alert


def process_check_for_alerts(service, check) -> None:
    """
    Evaluate a ServiceCheck and create or resolve alerts for the service.
    Avoids duplicate firing alerts on consecutive failures/degradations and
    resolves active alerts when the service recovers.
    """
    active_statuses = [Alert.Status.FIRING, Alert.Status.ACKNOWLEDGED]

    if not check.is_successful:
        if not Alert.objects.filter(service=service, status__in=active_statuses).exists():
            details = check.error_message.strip() if check.error_message else ""
            if not details and check.http_status_code is not None:
                details = f"Health check failed with HTTP status {check.http_status_code}."
            if not details:
                details = "Health check failed."
            Alert.objects.create(
                service=service,
                title=f"{service.name} is down",
                description=details,
                severity=Alert.Severity.CRITICAL,
                status=Alert.Status.FIRING,
            )
        return

    if (
        check.response_time_ms is not None
        and check.response_time_ms > service.response_time_threshold
    ):
        if not Alert.objects.filter(service=service, status__in=active_statuses).exists():
            Alert.objects.create(
                service=service,
                title=f"{service.name} high response time",
                description=(
                    f"Response time {check.response_time_ms}ms exceeded "
                    f"threshold {service.response_time_threshold}ms."
                ),
                severity=Alert.Severity.MEDIUM,
                status=Alert.Status.FIRING,
            )
        return

    # Service check is healthy: resolve any active alerts for this service.
    Alert.objects.filter(service=service, status__in=active_statuses).update(
        status=Alert.Status.RESOLVED,
        resolved_at=timezone.now(),
    )


def acknowledge_alert(alert: Alert) -> Alert:
    """Transition a FIRING alert to ACKNOWLEDGED."""
    if alert.status != Alert.Status.FIRING:
        raise ValidationError(
            {"status": f"Cannot acknowledge alert in '{alert.status}' status."}
        )
    alert.status = Alert.Status.ACKNOWLEDGED
    alert.save(update_fields=["status"])
    return alert


def resolve_alert(alert: Alert) -> Alert:
    """Transition a FIRING or ACKNOWLEDGED alert to RESOLVED."""
    if alert.status == Alert.Status.RESOLVED:
        raise ValidationError({"status": "Alert is already resolved."})
    alert.status = Alert.Status.RESOLVED
    alert.resolved_at = timezone.now()
    alert.save(update_fields=["status", "resolved_at"])
    return alert
