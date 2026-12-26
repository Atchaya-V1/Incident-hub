from datetime import timedelta
from unittest.mock import MagicMock, patch

import requests
from django.conf import settings
from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from alerts.models import Alert
from services.models import Service, ServiceCheck
from .checker import perform_http_check
from .queue import acquire_service_lock, enqueue_service_check, is_service_locked, release_service_lock
from .scheduler_service import is_service_due, schedule_due_checks
from .tasks import check_service

User = get_user_model()


class FakeRedis:
    """Minimal in-memory Redis substitute for deterministic unit tests."""

    def __init__(self):
        self.store = {}

    def set(self, key, value, nx=False, ex=None):
        if nx and key in self.store:
            return False
        self.store[key] = str(value).encode("utf-8") if not isinstance(value, bytes) else value
        return True

    def get(self, key):
        return self.store.get(key)

    def exists(self, key):
        return 1 if key in self.store else 0

    def delete(self, key):
        return 1 if self.store.pop(key, None) is not None else 0

    def ping(self):
        return True


class HTTPCheckerTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="monuser",
            email="monuser@example.com",
            password="StrongPassword!123",
        )
        self.service = Service.objects.create(
            owner=self.user,
            name="Test API",
            endpoint="https://api.example.com/health",
            response_time_threshold=500,
            check_interval_seconds=60,
            is_active=True,
        )

    @patch("monitoring.checker.requests.Session.get")
    def test_successful_http_check_updates_status_and_creates_check(self, mock_get):
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_get.return_value = mock_resp

        result = perform_http_check(self.service.id)
        self.assertEqual(result["status"], "checked")
        self.assertTrue(result["is_successful"])
        self.assertEqual(result["service_status"], Service.Status.HEALTHY)

        self.service.refresh_from_db()
        self.assertEqual(self.service.status, Service.Status.HEALTHY)
        self.assertIsNotNone(self.service.last_checked_at)
        self.assertEqual(ServiceCheck.objects.filter(service=self.service).count(), 1)
        self.assertEqual(Alert.objects.filter(service=self.service).count(), 0)

    @patch("monitoring.checker.requests.Session.get")
    def test_http_500_and_404_fail_and_trigger_alert_then_recover(self, mock_get):
        resp_500 = MagicMock()
        resp_500.status_code = 500
        mock_get.return_value = resp_500

        res1 = perform_http_check(self.service.id)
        self.assertFalse(res1["is_successful"])
        self.assertEqual(res1["service_status"], Service.Status.DOWN)
        self.assertEqual(
            Alert.objects.filter(service=self.service, status=Alert.Status.FIRING).count(),
            1,
        )

        # HTTP 404 also fails, but should not create a duplicate firing alert
        resp_404 = MagicMock()
        resp_404.status_code = 404
        mock_get.return_value = resp_404

        res2 = perform_http_check(self.service.id)
        self.assertFalse(res2["is_successful"])
        self.assertEqual(
            Alert.objects.filter(service=self.service, status=Alert.Status.FIRING).count(),
            1,
        )

        # Recovery resolves the firing alert
        resp_200 = MagicMock()
        resp_200.status_code = 200
        mock_get.return_value = resp_200

        res3 = perform_http_check(self.service.id)
        self.assertTrue(res3["is_successful"])
        self.assertEqual(res3["service_status"], Service.Status.HEALTHY)
        self.assertEqual(
            Alert.objects.filter(service=self.service, status=Alert.Status.FIRING).count(),
            0,
        )
        self.assertEqual(
            Alert.objects.filter(service=self.service, status=Alert.Status.RESOLVED).count(),
            1,
        )

    @patch("monitoring.checker.requests.Session.get")
    def test_connection_error_and_timeout(self, mock_get):
        mock_get.side_effect = requests.ConnectionError("DNS resolution failed")
        res1 = perform_http_check(self.service.id)
        self.assertFalse(res1["is_successful"])
        self.assertEqual(res1["service_status"], Service.Status.DOWN)
        self.assertIn("DNS resolution failed", res1["error_message"])

        mock_get.side_effect = requests.Timeout("timed out")
        res2 = perform_http_check(self.service.id)
        self.assertFalse(res2["is_successful"])
        self.assertEqual(res2["service_status"], Service.Status.DOWN)
        self.assertIn("timed out", res2["error_message"])

    @patch("monitoring.checker.time.perf_counter", side_effect=[10.0, 10.8])
    @patch("monitoring.checker.requests.Session.get")
    def test_slow_response_exceeding_threshold_marks_degraded(self, mock_get, _mock_perf):
        resp_200 = MagicMock()
        resp_200.status_code = 200
        mock_get.return_value = resp_200

        res = perform_http_check(self.service.id)
        self.assertTrue(res["is_successful"])
        self.assertEqual(res["response_time_ms"], 800)
        self.assertEqual(res["service_status"], Service.Status.DEGRADED)
        self.assertEqual(
            Alert.objects.filter(service=self.service, status=Alert.Status.FIRING).count(),
            1,
        )

    @patch("monitoring.checker.requests.Session.get")
    def test_inactive_service_is_skipped(self, mock_get):
        self.service.is_active = False
        self.service.save(update_fields=["is_active"])

        res = perform_http_check(self.service.id)
        self.assertEqual(res["status"], "skipped")
        self.assertEqual(res["reason"], "paused")
        mock_get.assert_not_called()
        self.assertEqual(ServiceCheck.objects.filter(service=self.service).count(), 0)


class SchedulerAndQueueTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="scheduser",
            email="scheduser@example.com",
            password="StrongPassword!123",
        )
        self.fake_redis = FakeRedis()
        self.fake_queue = MagicMock()
        self.fake_queue.connection = self.fake_redis
        self.fake_queue.enqueue.side_effect = lambda fn, sid, **kw: MagicMock(id=f"job-{sid}")

    def test_due_logic_intervals_pause_resume_and_restart(self):
        now = timezone.now()
        s_fast = Service.objects.create(
            owner=self.user,
            name="Fast",
            endpoint="https://fast.example.com",
            check_interval_seconds=60,
            is_active=True,
        )
        s_slow = Service.objects.create(
            owner=self.user,
            name="Slow",
            endpoint="https://slow.example.com",
            check_interval_seconds=300,
            is_active=True,
        )
        s_paused = Service.objects.create(
            owner=self.user,
            name="Paused",
            endpoint="https://paused.example.com",
            check_interval_seconds=60,
            is_active=False,
        )

        # Newly created active services are immediately due; paused is not
        self.assertTrue(is_service_due(s_fast, now))
        self.assertTrue(is_service_due(s_slow, now))
        self.assertFalse(is_service_due(s_paused, now))

        # After a check 90s ago: s_fast (60s) is due, s_slow (300s) is not
        s_fast.last_checked_at = now - timedelta(seconds=90)
        s_slow.last_checked_at = now - timedelta(seconds=90)
        s_fast.save(update_fields=["last_checked_at"])
        s_slow.save(update_fields=["last_checked_at"])

        self.assertTrue(is_service_due(s_fast, now))
        self.assertFalse(is_service_due(s_slow, now))

        # Updating interval on s_slow from 300 -> 60 makes it due immediately
        s_slow.check_interval_seconds = 60
        s_slow.save(update_fields=["check_interval_seconds"])
        self.assertTrue(is_service_due(s_slow, now))

        # Resuming paused service makes it eligible
        s_paused.is_active = True
        s_paused.save(update_fields=["is_active"])
        self.assertTrue(is_service_due(s_paused, now))

    def test_duplicate_job_prevention_and_lock_cleanup(self):
        service = Service.objects.create(
            owner=self.user,
            name="LockTest",
            endpoint="https://lock.example.com",
            check_interval_seconds=60,
            is_active=True,
        )

        first = schedule_due_checks(queue=self.fake_queue, connection=self.fake_redis)
        self.assertEqual(first["enqueued_ids"], [service.id])
        self.assertTrue(is_service_locked(service.id, connection=self.fake_redis))

        # Second poll while lock is held must skip enqueueing
        second = schedule_due_checks(queue=self.fake_queue, connection=self.fake_redis)
        self.assertEqual(second["enqueued_ids"], [])
        self.assertEqual(second["skipped_ids"], [service.id])

        # Lock release after task execution or failure allows future enqueue
        release_service_lock(service.id, connection=self.fake_redis)
        self.assertFalse(is_service_locked(service.id, connection=self.fake_redis))

        third = enqueue_service_check(service.id, queue=self.fake_queue, connection=self.fake_redis)
        self.assertIsNotNone(third)

    @patch("monitoring.tasks.release_service_lock")
    @patch("monitoring.tasks.perform_http_check", side_effect=RuntimeError("boom"))
    def test_task_cleans_up_lock_on_failure(self, _mock_check, mock_release):
        with self.assertRaises(RuntimeError):
            check_service(999)
        mock_release.assert_called_once_with(999)


class MonitoringHealthEndpointTests(APITestCase):
    def setUp(self):
        self.normal_user = User.objects.create_user(
            username="normal",
            email="normal@example.com",
            password="StrongPassword!123",
            role=User.Role.ENGINEER,
        )
        self.admin_user = User.objects.create_user(
            username="adminuser",
            email="adminuser@example.com",
            password="StrongPassword!123",
            role=User.Role.ADMIN,
        )

    def test_monitoring_health_requires_internal_token_or_admin(self):
        unauth = self.client.get("/api/internal/monitoring/health/")
        self.assertEqual(unauth.status_code, status.HTTP_401_UNAUTHORIZED)

        self.client.force_authenticate(user=self.normal_user)
        forbidden = self.client.get("/api/internal/monitoring/health/")
        self.assertEqual(forbidden.status_code, status.HTTP_403_FORBIDDEN)

    @patch("monitoring.views.get_monitoring_health")
    def test_monitoring_health_accessible_with_internal_token_or_admin(self, mock_health):
        mock_health.return_value = (
            {
                "status": "degraded",
                "redis": {"status": "healthy"},
                "scheduler": {"status": "running", "last_heartbeat": "2026-12-25T17:00:00Z"},
                "workers": {"status": "no_workers", "active_count": 0},
                "queue": {"name": "monitoring", "queued_jobs": 0, "started_jobs": 0, "failed_jobs": 0},
            },
            200,
        )

        resp_token = self.client.get(
            "/api/internal/monitoring/health/",
            HTTP_X_MONITORING_TOKEN=settings.INTERNAL_MONITORING_TOKEN,
        )
        self.assertEqual(resp_token.status_code, status.HTTP_200_OK)
        self.assertEqual(resp_token.data["workers"]["status"], "no_workers")

        self.client.force_authenticate(user=self.admin_user)
        resp_admin = self.client.get("/api/internal/monitoring/health/")
        self.assertEqual(resp_admin.status_code, status.HTTP_200_OK)
