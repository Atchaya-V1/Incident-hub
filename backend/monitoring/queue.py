import logging
from typing import Optional

import redis
from django.conf import settings
from rq import Queue

logger = logging.getLogger("monitoring")

LOCK_KEY_PREFIX = "monitoring:service_lock:"


def get_redis_connection() -> redis.Redis:
    """Create a Redis client from Django settings."""
    return redis.Redis(
        host=settings.REDIS_HOST,
        port=settings.REDIS_PORT,
        db=settings.REDIS_DB,
        password=getattr(settings, "REDIS_PASSWORD", None),
        socket_connect_timeout=5,
        socket_timeout=5,
    )


def get_monitoring_queue(connection: Optional[redis.Redis] = None) -> Queue:
    """Return the RQ Queue used for monitoring jobs."""
    conn = connection or get_redis_connection()
    return Queue(
        name=getattr(settings, "MONITORING_QUEUE_NAME", "monitoring"),
        connection=conn,
        default_timeout=getattr(settings, "MONITORING_JOB_TIMEOUT", 60),
    )


def lock_key_for_service(service_id: int) -> str:
    return f"{LOCK_KEY_PREFIX}{service_id}"


def acquire_service_lock(
    service_id: int,
    connection: Optional[redis.Redis] = None,
    ttl: Optional[int] = None,
) -> bool:
    """Atomically acquire a per-service distributed lock in Redis with TTL."""
    conn = connection or get_redis_connection()
    lock_ttl = ttl or getattr(settings, "MONITORING_LOCK_TTL", 90)
    return bool(conn.set(lock_key_for_service(service_id), "1", nx=True, ex=lock_ttl))


def release_service_lock(
    service_id: int,
    connection: Optional[redis.Redis] = None,
) -> None:
    """Release the per-service lock in Redis."""
    try:
        conn = connection or get_redis_connection()
        conn.delete(lock_key_for_service(service_id))
    except Exception:
        logger.warning(
            "Failed to release Redis lock for service_id=%s",
            service_id,
            exc_info=True,
        )


def is_service_locked(
    service_id: int,
    connection: Optional[redis.Redis] = None,
) -> bool:
    """Check whether a monitoring job is already locked/in-flight for this service."""
    conn = connection or get_redis_connection()
    return bool(conn.exists(lock_key_for_service(service_id)))


def enqueue_service_check(
    service_id: int,
    queue: Optional[Queue] = None,
    connection: Optional[redis.Redis] = None,
):
    """
    Enqueue a monitoring check for `service_id` if not already locked/queued.
    Returns the RQ Job if enqueued, or None if skipped due to an existing lock.
    """
    conn = connection or (queue.connection if queue is not None else get_redis_connection())
    if not acquire_service_lock(service_id, connection=conn):
        logger.debug(
            "Skipping enqueue for service_id=%s: check already queued or running",
            service_id,
        )
        return None

    target_queue = queue or get_monitoring_queue(connection=conn)
    try:
        job = target_queue.enqueue(
            "monitoring.tasks.check_service",
            service_id,
            job_timeout=getattr(settings, "MONITORING_JOB_TIMEOUT", 60),
        )
        logger.info(
            "Enqueued monitoring job job_id=%s for service_id=%s",
            job.id,
            service_id,
        )
        return job
    except Exception:
        release_service_lock(service_id, connection=conn)
        logger.error(
            "Failed to enqueue monitoring job for service_id=%s",
            service_id,
            exc_info=True,
        )
        raise
