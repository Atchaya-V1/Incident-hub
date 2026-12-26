from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from alerts.models import Alert
from incidents.models import Incident
from services.models import Service

User = get_user_model()


class DashboardAndHealthAPITests(APITestCase):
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

    def test_health_endpoint_is_public(self):
        resp = self.client.get("/api/health/")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data["status"], "healthy")

    def test_dashboard_empty_state(self):
        self.client.force_authenticate(user=self.user1)
        resp = self.client.get("/api/dashboard/")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data["services"]["total"], 0)
        self.assertEqual(resp.data["alerts"]["total"], 0)
        self.assertEqual(resp.data["incidents"]["total"], 0)
        self.assertEqual(resp.data["recent_incidents"], [])
        self.assertEqual(resp.data["recent_alerts"], [])
        self.assertEqual(resp.data["service_health"], [])

    def test_dashboard_counts_and_user_isolation(self):
        s1 = Service.objects.create(
            owner=self.user1,
            name="S1",
            endpoint="https://s1.example.com",
            status=Service.Status.HEALTHY,
        )
        s2 = Service.objects.create(
            owner=self.user1,
            name="S2",
            endpoint="https://s2.example.com",
            status=Service.Status.DOWN,
            is_active=False,
        )
        s_other = Service.objects.create(
            owner=self.user2,
            name="Other",
            endpoint="https://other.example.com",
            status=Service.Status.DOWN,
        )

        Alert.objects.create(service=s1, title="A1", status=Alert.Status.FIRING)
        Alert.objects.create(service=s_other, title="A_other", status=Alert.Status.FIRING)

        Incident.objects.create(service=s1, title="I1", status=Incident.Status.OPEN)
        Incident.objects.create(service=s_other, title="I_other", status=Incident.Status.OPEN)

        self.client.force_authenticate(user=self.user1)
        resp = self.client.get("/api/dashboard/")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data["services"]["total"], 2)
        self.assertEqual(resp.data["services"]["healthy"], 1)
        self.assertEqual(resp.data["services"]["paused"], 1)
        self.assertEqual(resp.data["alerts"]["total"], 1)
        self.assertEqual(resp.data["alerts"]["firing"], 1)
        self.assertEqual(resp.data["incidents"]["total"], 1)
        self.assertEqual(resp.data["incidents"]["open"], 1)
        self.assertEqual(len(resp.data["recent_alerts"]), 1)
        self.assertEqual(len(resp.data["recent_incidents"]), 1)
        self.assertEqual(len(resp.data["service_health"]), 2)

    def test_openapi_schema_and_docs_endpoints(self):
        schema_resp = self.client.get("/api/schema/")
        self.assertEqual(schema_resp.status_code, status.HTTP_200_OK)
        docs_resp = self.client.get("/api/docs/")
        self.assertEqual(docs_resp.status_code, status.HTTP_200_OK)
        redoc_resp = self.client.get("/api/redoc/")
        self.assertEqual(redoc_resp.status_code, status.HTTP_200_OK)
