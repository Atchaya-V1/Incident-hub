import logging
import signal
from typing import Optional

from apscheduler.schedulers.blocking import BlockingScheduler
from django.conf import settings
from django.utils import timezone

from .scheduler_service import schedule_due_checks

logger = logging.getLogger("monitoring")


def create_scheduler(poll_interval_seconds: Optional[int] = None) -> BlockingScheduler:
    """Build and configure the APScheduler BlockingScheduler instance."""
    interval = poll_interval_seconds or getattr(settings, "MONITORING_SCHEDULER_INTERVAL", 15)
    heartbeat_ttl = max(60, interval * 3)

    scheduler = BlockingScheduler(timezone=timezone.get_current_timezone())
    scheduler.add_job(
        schedule_due_checks,
        trigger="interval",
        seconds=interval,
        kwargs={"heartbeat_ttl": heartbeat_ttl},
        id="monitoring_poll_due_services",
        max_instances=1,
        coalesce=True,
        next_run_time=timezone.now(),
    )
    return scheduler


def run_scheduler_forever(poll_interval_seconds: Optional[int] = None) -> None:
    """Start the APScheduler process and handle graceful shutdown signals."""
    interval = poll_interval_seconds or getattr(settings, "MONITORING_SCHEDULER_INTERVAL", 15)
    scheduler = create_scheduler(poll_interval_seconds=interval)

    def _shutdown(signum, frame):
        logger.info("Received signal %s; shutting down monitoring scheduler", signum)
        scheduler.shutdown(wait=False)

    signal.signal(signal.SIGINT, _shutdown)
    signal.signal(signal.SIGTERM, _shutdown)

    logger.info("Starting APScheduler monitoring loop (poll_interval=%ss)", interval)
    try:
        scheduler.start()
    except (KeyboardInterrupt, SystemExit):
        logger.info("Monitoring scheduler stopped")
