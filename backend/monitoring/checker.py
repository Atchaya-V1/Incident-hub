import logging
import time
from typing import Optional

import requests
from django.conf import settings
from django.utils import timezone

from services.models import Service
from services.services import record_service_check

logger = logging.getLogger("monitoring")


def perform_http_check(
    service_id: int,
    timeout: Optional[int] = None,
    max_redirects: Optional[int] = None,
) -> dict:
    """
    Execute an HTTP GET check for the given Service ID and persist the result
    using the shared `record_service_check` business logic.
    """
    service = Service.objects.filter(pk=service_id).first()
    if service is None:
        logger.warning("Service not found for check: service_id=%s", service_id)
        return {"status": "skipped", "reason": "not_found", "service_id": service_id}

    if not service.is_active:
        logger.info(
            "Skipping check for paused service: service_id=%s name=%s",
            service.id,
            service.name,
        )
        return {"status": "skipped", "reason": "paused", "service_id": service.id}

    request_timeout = timeout or getattr(settings, "MONITORING_REQUEST_TIMEOUT", 10)
    redirect_limit = max_redirects or getattr(settings, "MONITORING_MAX_REDIRECTS", 5)

    session = requests.Session()
    session.max_redirects = redirect_limit

    is_successful = False
    response_time_ms: Optional[int] = None
    http_status_code: Optional[int] = None
    error_message = ""
    checked_at = timezone.now()

    start = time.perf_counter()
    try:
        response = session.get(
            service.endpoint,
            timeout=request_timeout,
            allow_redirects=True,
            headers={"User-Agent": "IncidentHub-Monitor/1.0"},
        )
        elapsed_ms = int(round((time.perf_counter() - start) * 1000))
        response_time_ms = max(0, elapsed_ms)
        http_status_code = response.status_code

        if 200 <= response.status_code <= 399:
            is_successful = True
            logger.info(
                "Monitoring check succeeded: service_id=%s status=%s response_time_ms=%s",
                service.id,
                http_status_code,
                response_time_ms,
            )
        else:
            is_successful = False
            error_message = f"HTTP {response.status_code}"
            logger.warning(
                "Monitoring check failed with HTTP error: service_id=%s status=%s response_time_ms=%s",
                service.id,
                http_status_code,
                response_time_ms,
            )
    except requests.Timeout:
        elapsed_ms = int(round((time.perf_counter() - start) * 1000))
        response_time_ms = max(0, elapsed_ms)
        error_message = f"Request timed out after {request_timeout}s"
        logger.warning(
            "Monitoring check timed out: service_id=%s timeout=%ss",
            service.id,
            request_timeout,
        )
    except requests.TooManyRedirects:
        error_message = f"Exceeded maximum redirects ({redirect_limit})"
        logger.warning(
            "Monitoring check exceeded redirects: service_id=%s max_redirects=%s",
            service.id,
            redirect_limit,
        )
    except requests.RequestException as exc:
        error_message = str(exc)[:500] or "Connection error"
        logger.warning(
            "Monitoring check connection failure: service_id=%s error=%s",
            service.id,
            error_message,
        )
    finally:
        session.close()

    check = record_service_check(
        service,
        is_successful=is_successful,
        response_time_ms=response_time_ms,
        http_status_code=http_status_code,
        error_message=error_message,
        checked_at=checked_at,
    )
    service.refresh_from_db(fields=["status"])

    return {
        "status": "checked",
        "service_id": service.id,
        "check_id": check.id,
        "is_successful": check.is_successful,
        "service_status": service.status,
        "http_status_code": check.http_status_code,
        "response_time_ms": check.response_time_ms,
        "error_message": check.error_message,
    }
