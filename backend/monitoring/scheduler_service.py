import logging
from datetime import timedelta
from typing import Optional

from django.db import DatabaseError
from django.utils import timezone
from redis.exceptions import RedisError

from services.models import Service
from .queue import enqueue_service_check, get_monitoring_queue, get_redis_connection

logger = logging.getLogger("monitoring")

SCHEDULER_HEARTBEAT_KEY = "monitoring:scheduler:heartbeat"


def is_service_due(service: Service, current_time=None) -> bool:
    """Return True if an active service is due for a monitoring check."""
    if not service.is_active:
        return False
    now = current_time or timezone.now()
    if service.last_checked_at is None:
        return True
    next_due = service.last_checked_at + timedelta(seconds=service.check_interval_seconds)
    return now >= next_due


def get_due_services(current_time=None) -> list[Service]:
    """Query active services and return those due for monitoring."""
    now = current_time or timezone.now()
    active_services = Service.objects.filter(is_active=True).only(
        "id", "name", "is_active", "last_checked_at", "check_interval_seconds"
    )
    return [service for service in active_services if is_service_due(service, now)]


def record_scheduler_heartbeat(connection, ttl: int = 60) -> None:
    """Record a short-lived heartbeat in Redis so health checks can observe the scheduler."""
    connection.set(SCHEDULER_HEARTBEAT_KEY, timezone.now().isoformat(), ex=ttl)


def schedule_due_checks(
    queue=None,
    connection=None,
    current_time=None,
    heartbeat_ttl: int = 60,
) -> dict:
    """
    Scan active services, determine which checks are due, and enqueue RQ jobs.
    Handles database and Redis errors gracefully so the scheduler loop stays alive.
    """
    now = current_time or timezone.now()
    logger.debug("Scheduler polling for due services at %s", now.isoformat())

    try:
        due_services = get_due_services(current_time=now)
    except DatabaseError:
        logger.exception("Database error while polling active services")
        return {"due_count": 0, "enqueued_ids": [], "skipped_ids": [], "error": "database_error"}

    try:
        conn = connection or (queue.connection if queue is not None else get_redis_connection())
        record_scheduler_heartbeat(conn, ttl=heartbeat_ttl)
        target_queue = queue or get_monitoring_queue(connection=conn)
    except RedisError:
        logger.error("Redis connection failure during scheduler poll", exc_info=True)
        return {"due_count": len(due_services), "enqueued_ids": [], "skipped_ids": [], "error": "redis_error"}

    if due_services:
        logger.info(
            "Selected %s due service(s) for monitoring: %s",
            len(due_services),
            [s.id for s in due_services],
        )

    enqueued_ids = []
    skipped_ids = []

    for service in due_services:
        try:
            job = enqueue_service_check(service.id, queue=target_queue, connection=conn)
            if job is not None:
                enqueued_ids.append(service.id)
            else:
                skipped_ids.append(service.id)
        except RedisError:
            logger.error(
                "Redis error while enqueueing service_id=%s",
                service.id,
                exc_info=True,
            )
            skipped_ids.append(service.id)

    return {
        "due_count": len(due_services),
        "enqueued_ids": enqueued_ids,
        "skipped_ids": skipped_ids,
    }
