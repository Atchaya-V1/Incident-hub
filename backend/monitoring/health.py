import logging

from redis.exceptions import RedisError
from rq import Worker

from .queue import get_monitoring_queue, get_redis_connection
from .scheduler_service import SCHEDULER_HEARTBEAT_KEY

logger = logging.getLogger("monitoring")


def get_monitoring_health() -> tuple[dict, int]:
    """
    Inspect Redis connectivity, scheduler heartbeat, and RQ worker/queue state.
    Returns (payload_dict, http_status_code).
    """
    try:
        conn = get_redis_connection()
        conn.ping()
    except RedisError as exc:
        logger.error("Monitoring health check failed: Redis unreachable", exc_info=True)
        return (
            {
                "status": "unhealthy",
                "redis": {"status": "unhealthy", "error": str(exc)},
                "scheduler": {"status": "unknown", "last_heartbeat": None},
                "workers": {"status": "unknown", "active_count": 0},
                "queue": {"name": None, "queued_jobs": 0, "started_jobs": 0, "failed_jobs": 0},
            },
            503,
        )

    heartbeat_raw = conn.get(SCHEDULER_HEARTBEAT_KEY)
    heartbeat = heartbeat_raw.decode("utf-8") if heartbeat_raw else None
    scheduler_status = "running" if heartbeat else "stopped_or_unknown"

    queue = get_monitoring_queue(connection=conn)
    workers = Worker.all(queue=queue)
    worker_count = len(workers)
    worker_status = "healthy" if worker_count > 0 else "no_workers"

    overall_status = (
        "healthy"
        if worker_count > 0 and heartbeat is not None
        else "degraded"
    )

    return (
        {
            "status": overall_status,
            "redis": {"status": "healthy"},
            "scheduler": {
                "status": scheduler_status,
                "last_heartbeat": heartbeat,
            },
            "workers": {
                "status": worker_status,
                "active_count": worker_count,
            },
            "queue": {
                "name": queue.name,
                "queued_jobs": len(queue),
                "started_jobs": queue.started_job_registry.count,
                "failed_jobs": queue.failed_job_registry.count,
            },
        },
        200,
    )
