from typing import Optional

from django.db import transaction
from django.db.models import Avg, Count, Q
from django.utils import timezone

from alerts.services import process_check_for_alerts
from .models import Service, ServiceCheck


def evaluate_service_status(
    service: Service,
    is_successful: bool,
    response_time_ms: Optional[int],
) -> str:
    """Determine the service health status from a monitoring check result."""
    if not is_successful:
        return Service.Status.DOWN
    if response_time_ms is not None and response_time_ms > service.response_time_threshold:
        return Service.Status.DEGRADED
    return Service.Status.HEALTHY


@transaction.atomic
def record_service_check(
    service: Service,
    *,
    is_successful: bool,
    response_time_ms: Optional[int] = None,
    http_status_code: Optional[int] = None,
    error_message: str = "",
    checked_at=None,
) -> ServiceCheck:
    """Persist a ServiceCheck, update Service health/timestamp, and evaluate alerts."""
    check_time = checked_at or timezone.now()
    check = ServiceCheck.objects.create(
        service=service,
        is_successful=is_successful,
        response_time_ms=response_time_ms,
        http_status_code=http_status_code,
        error_message=error_message or "",
        checked_at=check_time,
    )

    new_status = evaluate_service_status(service, is_successful, response_time_ms)
    service.status = new_status
    service.last_checked_at = check_time
    service.save(update_fields=["status", "last_checked_at", "updated_at"])

    process_check_for_alerts(service, check)
    return check


def pause_service(service: Service) -> Service:
    """Pause monitoring for a service without deleting check history."""
    if service.is_active:
        service.is_active = False
        service.save(update_fields=["is_active", "updated_at"])
    return service


def resume_service(service: Service) -> Service:
    """Resume monitoring for a paused service."""
    if not service.is_active:
        service.is_active = True
        service.save(update_fields=["is_active", "updated_at"])
    return service


def calculate_service_stats(service: Service) -> dict:
    """Calculate uptime and response-time statistics from ServiceCheck history."""
    aggregates = ServiceCheck.objects.filter(service=service).aggregate(
        total_checks=Count("id"),
        successful_checks=Count("id", filter=Q(is_successful=True)),
        avg_response=Avg("response_time_ms", filter=Q(response_time_ms__isnull=False)),
    )

    total_checks = aggregates["total_checks"] or 0
    successful_checks = aggregates["successful_checks"] or 0
    failed_checks = total_checks - successful_checks

    uptime_percentage = (
        round((successful_checks / total_checks) * 100, 2)
        if total_checks > 0
        else None
    )

    avg_response = aggregates["avg_response"]
    average_response_time_ms = round(avg_response, 2) if avg_response is not None else None

    latest_check = (
        ServiceCheck.objects.filter(service=service)
        .order_by("-checked_at")
        .values("response_time_ms")
        .first()
    )
    latest_response_time_ms = latest_check["response_time_ms"] if latest_check else None

    return {
        "uptime_percentage": uptime_percentage,
        "total_checks": total_checks,
        "successful_checks": successful_checks,
        "failed_checks": failed_checks,
        "average_response_time_ms": average_response_time_ms,
        "latest_response_time_ms": latest_response_time_ms,
        "last_checked_at": service.last_checked_at,
        "current_status": service.status,
    }
