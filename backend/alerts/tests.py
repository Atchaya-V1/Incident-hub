from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from services.models import Service
from services.services import record_service_check
from .models import Alert

User = get_user_model()


class AlertAPITests(APITestCase):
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
        self.service1 = Service.objects.create(
            owner=self.user1,
            name="Billing API",
            endpoint="https://billing.example.com",
        )
        self.service2 = Service.objects.create(
            owner=self.user2,
            name="Other API",
            endpoint="https://other.example.com",
        )

    def test_duplicate_firing_alerts_prevented_and_auto_resolved_on_recovery(self):
        record_service_check(self.service1, is_successful=False, error_message="500 Error")
        record_service_check(self.service1, is_successful=False, error_message="502 Error")

        self.assertEqual(
            Alert.objects.filter(service=self.service1, status=Alert.Status.FIRING).count(),
            1,
        )

        record_service_check(self.service1, is_successful=True, response_time_ms=120, http_status_code=200)
        self.assertEqual(
            Alert.objects.filter(service=self.service1, status=Alert.Status.FIRING).count(),
            0,
        )
        self.assertEqual(
            Alert.objects.filter(service=self.service1, status=Alert.Status.RESOLVED).count(),
            1,
        )

    def test_alert_isolation_acknowledge_and_resolve(self):
        record_service_check(self.service1, is_successful=False, error_message="Down")
        record_service_check(self.service2, is_successful=False, error_message="Down")

        a1 = Alert.objects.get(service=self.service1)
        a2 = Alert.objects.get(service=self.service2)

        self.client.force_authenticate(user=self.user1)

        list_resp = self.client.get("/api/alerts/")
        self.assertEqual(list_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(list_resp.data["count"], 1)
        self.assertEqual(list_resp.data["results"][0]["id"], a1.id)

        other_resp = self.client.get(f"/api/alerts/{a2.id}/")
        self.assertEqual(other_resp.status_code, status.HTTP_404_NOT_FOUND)

        ack_resp = self.client.post(f"/api/alerts/{a1.id}/acknowledge/")
        self.assertEqual(ack_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(ack_resp.data["status"], Alert.Status.ACKNOWLEDGED)

        # Cannot acknowledge twice
        ack_again = self.client.post(f"/api/alerts/{a1.id}/acknowledge/")
        self.assertEqual(ack_again.status_code, status.HTTP_400_BAD_REQUEST)

        resolve_resp = self.client.post(f"/api/alerts/{a1.id}/resolve/")
        self.assertEqual(resolve_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resolve_resp.data["status"], Alert.Status.RESOLVED)
        self.assertIsNotNone(resolve_resp.data["resolved_at"])
