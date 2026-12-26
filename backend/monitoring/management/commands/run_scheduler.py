import logging

from django.conf import settings
from django.core.management.base import BaseCommand
from django.db import connections

from monitoring.queue import get_redis_connection
from monitoring.scheduler import run_scheduler_forever

logger = logging.getLogger("monitoring")


class Command(BaseCommand):
    help = "Run the APScheduler monitoring loop to enqueue due service checks into Redis."

    def add_arguments(self, parser):
        parser.add_argument(
            "--interval",
            type=int,
            default=None,
            help="Polling interval in seconds (defaults to MONITORING_SCHEDULER_INTERVAL).",
        )

    def handle(self, *args, **options):
        interval = options["interval"] or getattr(settings, "MONITORING_SCHEDULER_INTERVAL", 15)
        self.stdout.write(
            self.style.NOTICE(f"Starting IncidentHub monitoring scheduler (interval={interval}s)...")
        )

        # Verify PostgreSQL connectivity on startup
        connections["default"].ensure_connection()
        logger.info("Scheduler connected to PostgreSQL")

        # Verify Redis connectivity on startup
        conn = get_redis_connection()
        conn.ping()
        logger.info("Scheduler connected to Redis")

        run_scheduler_forever(poll_interval_seconds=interval)
