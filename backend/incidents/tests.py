from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from alerts.models import Alert
from services.models import Service
from .models import Incident, IncidentActivity

User = get_user_model()


class IncidentAPITests(APITestCase):
    def setUp(self):
        self.user1 = User.objects.create_user(
            username="user1",
            email="user1@example.com",
            password="StrongPassword!123",
            role=User.Role.ENGINEER,
        )
        self.user2 = User.objects.create_user(
            username="user2",
            email="user2@example.com",
            password="StrongPassword!123",
            role=User.Role.ENGINEER,
        )
        self.service1 = Service.objects.create(
            owner=self.user1,
            name="Auth API",
            endpoint="https://auth.example.com",
        )
        self.service2 = Service.objects.create(
            owner=self.user2,
            name="Private API",
            endpoint="https://private.example.com",
        )
        self.alert1 = Alert.objects.create(
            service=self.service1,
            title="Auth API is down",
            severity=Alert.Severity.CRITICAL,
        )
        self.alert2 = Alert.objects.create(
            service=self.service1,
            title="Auth API latency",
            severity=Alert.Severity.MEDIUM,
        )

    def test_create_incident_attach_alerts_lifecycle_assign_comments_and_activity(self):
        self.client.force_authenticate(user=self.user1)

        create_resp = self.client.post(
            "/api/incidents/",
            {
                "title": "Auth Outage",
                "description": "Users cannot log in",
                "priority": Incident.Priority.CRITICAL,
                "service": self.service1.id,
                "alerts": [self.alert1.id, self.alert2.id],
            },
            format="json",
        )
        self.assertEqual(create_resp.status_code, status.HTTP_201_CREATED)
        inc_id = create_resp.data["id"]
        self.assertEqual(len(create_resp.data["alerts_detail"]), 2)

        # Transition OPEN -> INVESTIGATING -> RESOLVED -> CLOSED
        inv_resp = self.client.post(f"/api/incidents/{inc_id}/investigate/")
        self.assertEqual(inv_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(inv_resp.data["status"], Incident.Status.INVESTIGATING)

        assign_resp = self.client.post(
            f"/api/incidents/{inc_id}/assign/",
            {"assigned_to": self.user2.id},
            format="json",
        )
        self.assertEqual(assign_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(assign_resp.data["assigned_to"], self.user2.id)

        comment_resp = self.client.post(
            f"/api/incidents/{inc_id}/comments/",
            {"message": "Root cause identified.", "author": self.user2.id},
            format="json",
        )
        self.assertEqual(comment_resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(comment_resp.data["author"], self.user1.id)

        res_resp = self.client.post(f"/api/incidents/{inc_id}/resolve/")
        self.assertEqual(res_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(res_resp.data["status"], Incident.Status.RESOLVED)
        self.assertIsNotNone(res_resp.data["resolved_at"])

        close_resp = self.client.post(f"/api/incidents/{inc_id}/close/")
        self.assertEqual(close_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(close_resp.data["status"], Incident.Status.CLOSED)

        # Invalid transition from CLOSED -> ACKNOWLEDGE
        bad_trans = self.client.post(f"/api/incidents/{inc_id}/acknowledge/")
        self.assertEqual(bad_trans.status_code, status.HTTP_400_BAD_REQUEST)

        # Activities logged
        act_resp = self.client.get(f"/api/incidents/{inc_id}/activities/")
        self.assertEqual(act_resp.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(act_resp.data["count"], 5)
        self.assertTrue(
            IncidentActivity.objects.filter(incident_id=inc_id, action="CREATED").exists()
        )

    def test_prevent_unauthorized_incident_access(self):
        incident = Incident.objects.create(
            title="Private Incident",
            service=self.service2,
        )
        self.client.force_authenticate(user=self.user1)
        resp = self.client.get(f"/api/incidents/{incident.id}/")
        self.assertEqual(resp.status_code, status.HTTP_404_NOT_FOUND)
