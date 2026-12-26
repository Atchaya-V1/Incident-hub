from django.conf import settings
from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Service, ServiceCheck

User = get_user_model()


class ServiceAndMonitoringAPITests(APITestCase):
    def setUp(self):
        self.user1 = User.objects.create_user(
            username="user1",
            email="user1@example.com",
            password="StrongPassword!123",
        )
        self.user2 = User.objects.create_user(
            username="user2",
            email="user2@example.com",
            password="StrongPassword!123",
        )
        self.monitoring_headers = {
            "HTTP_X_MONITORING_TOKEN": settings.INTERNAL_MONITORING_TOKEN
        }

    def test_create_service_and_auto_assign_owner(self):
        self.client.force_authenticate(user=self.user1)
        payload = {
            "name": "Payment API",
            "endpoint": "https://api.example.com/health",
            "response_time_threshold": 800,
            "check_interval_seconds": 120,
            "owner": self.user2.id,  # should be ignored
            "status": Service.Status.DOWN,  # read-only, should be ignored
        }
        resp = self.client.post("/api/services/", payload, format="json")
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        service = Service.objects.get(pk=resp.data["id"])
        self.assertEqual(service.owner, self.user1)
        self.assertEqual(service.status, Service.Status.HEALTHY)

    def test_create_service_validation_errors(self):
        self.client.force_authenticate(user=self.user1)

        missing_name = self.client.post(
            "/api/services/",
            {"name": "", "endpoint": "https://api.example.com"},
            format="json",
        )
        self.assertEqual(missing_name.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("name", missing_name.data)

        invalid_url = self.client.post(
            "/api/services/",
            {"name": "Bad URL", "endpoint": "ftp://example.com"},
            format="json",
        )
        self.assertEqual(invalid_url.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("endpoint", invalid_url.data)

        invalid_interval = self.client.post(
            "/api/services/",
            {
                "name": "Fast",
                "endpoint": "https://example.com",
                "check_interval_seconds": 30,
                "response_time_threshold": 0,
            },
            format="json",
        )
        self.assertEqual(invalid_interval.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("check_interval_seconds", invalid_interval.data)
        self.assertIn("response_time_threshold", invalid_interval.data)

    def test_user_isolation_and_pause_resume(self):
        s1 = Service.objects.create(
            owner=self.user1,
            name="User1 Service",
            endpoint="https://u1.example.com",
        )
        s2 = Service.objects.create(
            owner=self.user2,
            name="User2 Service",
            endpoint="https://u2.example.com",
        )
        self.client.force_authenticate(user=self.user1)

        list_resp = self.client.get("/api/services/")
        self.assertEqual(list_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(list_resp.data["count"], 1)
        self.assertEqual(list_resp.data["results"][0]["id"], s1.id)

        other_resp = self.client.get(f"/api/services/{s2.id}/")
        self.assertEqual(other_resp.status_code, status.HTTP_404_NOT_FOUND)

        pause_resp = self.client.post(f"/api/services/{s1.id}/pause/")
        self.assertEqual(pause_resp.status_code, status.HTTP_200_OK)
        self.assertFalse(pause_resp.data["is_active"])

        resume_resp = self.client.post(f"/api/services/{s1.id}/resume/")
        self.assertEqual(resume_resp.status_code, status.HTTP_200_OK)
        self.assertTrue(resume_resp.data["is_active"])

    def test_monitoring_checks_stats_and_internal_permission(self):
        service = Service.objects.create(
            owner=self.user1,
            name="Core API",
            endpoint="https://core.example.com",
            response_time_threshold=500,
        )

        # No check history -> uptime_percentage must be None
        self.client.force_authenticate(user=self.user1)
        empty_stats = self.client.get(f"/api/services/{service.id}/stats/")
        self.assertEqual(empty_stats.status_code, status.HTTP_200_OK)
        self.assertIsNone(empty_stats.data["uptime_percentage"])
        self.assertEqual(empty_stats.data["total_checks"], 0)

        # Ordinary user cannot submit internal monitoring results
        forbidden_resp = self.client.post(
            f"/api/internal/services/{service.id}/checks/",
            {"is_successful": True, "response_time_ms": 100},
            format="json",
        )
        self.assertEqual(forbidden_resp.status_code, status.HTTP_403_FORBIDDEN)

        # Unauthenticated request without monitoring token -> 401
        self.client.force_authenticate(user=None)
        unauth_resp = self.client.post(
            f"/api/internal/services/{service.id}/checks/",
            {"is_successful": True, "response_time_ms": 100},
            format="json",
        )
        self.assertEqual(unauth_resp.status_code, status.HTTP_401_UNAUTHORIZED)

        # Authorized worker records healthy check
        ok_resp = self.client.post(
            f"/api/internal/services/{service.id}/checks/",
            {"is_successful": True, "response_time_ms": 200, "http_status_code": 200},
            format="json",
            **self.monitoring_headers,
        )
        self.assertEqual(ok_resp.status_code, status.HTTP_201_CREATED)
        service.refresh_from_db()
        self.assertEqual(service.status, Service.Status.HEALTHY)
        self.assertIsNotNone(service.last_checked_at)

        # Authorized worker records degraded check
        degraded_resp = self.client.post(
            f"/api/internal/services/{service.id}/checks/",
            {"is_successful": True, "response_time_ms": 800, "http_status_code": 200},
            format="json",
            **self.monitoring_headers,
        )
        self.assertEqual(degraded_resp.status_code, status.HTTP_201_CREATED)
        service.refresh_from_db()
        self.assertEqual(service.status, Service.Status.DEGRADED)

        # Authorized worker records failed check
        fail_resp = self.client.post(
            f"/api/internal/services/{service.id}/checks/",
            {"is_successful": False, "error_message": "Connection timeout"},
            format="json",
            **self.monitoring_headers,
        )
        self.assertEqual(fail_resp.status_code, status.HTTP_201_CREATED)
        service.refresh_from_db()
        self.assertEqual(service.status, Service.Status.DOWN)

        # Owner can read check history and stats
        self.client.force_authenticate(user=self.user1)
        checks_resp = self.client.get(f"/api/services/{service.id}/checks/")
        self.assertEqual(checks_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(checks_resp.data["count"], 3)

        stats_resp = self.client.get(f"/api/services/{service.id}/stats/")
        self.assertEqual(stats_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(stats_resp.data["total_checks"], 3)
        self.assertEqual(stats_resp.data["successful_checks"], 2)
        self.assertEqual(stats_resp.data["failed_checks"], 1)
        self.assertEqual(stats_resp.data["uptime_percentage"], 66.67)
        self.assertEqual(stats_resp.data["current_status"], Service.Status.DOWN)
