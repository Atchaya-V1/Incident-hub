import logging

from django.conf import settings
from django.core.management.base import BaseCommand
from rq import Worker

from monitoring.queue import get_redis_connection

logger = logging.getLogger("monitoring")


class Command(BaseCommand):
    help = "Start an RQ worker for IncidentHub monitoring queues."

    def add_arguments(self, parser):
        parser.add_argument(
            "queues",
            nargs="*",
            default=[getattr(settings, "MONITORING_QUEUE_NAME", "monitoring")],
            help="RQ queue names to listen on (default: monitoring).",
        )
        parser.add_argument(
            "--burst",
            action="store_true",
            help="Run in burst mode (process queued jobs and exit).",
        )

    def handle(self, *args, **options):
        queues = options["queues"]
        burst = options["burst"]
        conn = get_redis_connection()
        conn.ping()

        logger.info("Starting RQ worker on queues=%s burst=%s", queues, burst)
        self.stdout.write(
            self.style.NOTICE(f"Starting RQ worker on queues: {', '.join(queues)}")
        )
        worker = Worker(queues, connection=conn)
        worker.work(burst=burst, with_scheduler=False)
