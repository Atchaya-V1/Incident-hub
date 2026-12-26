import logging

from .checker import perform_http_check
from .queue import release_service_lock

logger = logging.getLogger("monitoring")


def check_service(service_id: int) -> dict:
    """RQ background task to run an HTTP monitoring check for a service."""
    logger.info("Starting RQ monitoring task for service_id=%s", service_id)
    try:
        result = perform_http_check(service_id)
        logger.info(
            "Completed RQ monitoring task for service_id=%s result_status=%s",
            service_id,
            result.get("status"),
        )
        return result
    except Exception:
        logger.exception("Unhandled exception in check_service for service_id=%s", service_id)
        raise
    finally:
        release_service_lock(service_id)
