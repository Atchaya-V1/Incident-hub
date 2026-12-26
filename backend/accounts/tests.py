from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

User = get_user_model()


class AuthenticationAPITests(APITestCase):
    def setUp(self):
        self.register_url = "/api/auth/register/"
        self.login_url = "/api/auth/login/"
        self.refresh_url = "/api/auth/token/refresh/"
        self.me_url = "/api/auth/me/"

    def test_register_success_and_no_password_returned(self):
        payload = {
            "username": "alice",
            "email": "alice@example.com",
            "password": "StrongPassword!123",
            "first_name": "Alice",
            "last_name": "Smith",
        }
        response = self.client.post(self.register_url, payload, format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["username"], "alice")
        self.assertEqual(response.data["email"], "alice@example.com")
        self.assertNotIn("password", response.data)

        user = User.objects.get(username="alice")
        self.assertTrue(user.check_password("StrongPassword!123"))
        self.assertEqual(user.role, User.Role.ENGINEER)

    def test_register_rejects_duplicate_username_and_email(self):
        User.objects.create_user(
            username="alice",
            email="alice@example.com",
            password="StrongPassword!123",
        )
        dup_username = self.client.post(
            self.register_url,
            {
                "username": "alice",
                "email": "other@example.com",
                "password": "StrongPassword!123",
            },
            format="json",
        )
        self.assertEqual(dup_username.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("username", dup_username.data)

        dup_email = self.client.post(
            self.register_url,
            {
                "username": "bob",
                "email": "ALICE@example.com",
                "password": "StrongPassword!123",
            },
            format="json",
        )
        self.assertEqual(dup_email.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("email", dup_email.data)

    def test_login_success_and_token_refresh(self):
        User.objects.create_user(
            username="alice",
            email="alice@example.com",
            password="StrongPassword!123",
        )
        response = self.client.post(
            self.login_url,
            {"username": "alice", "password": "StrongPassword!123"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("access", response.data)
        self.assertIn("refresh", response.data)

        refresh_resp = self.client.post(
            self.refresh_url,
            {"refresh": response.data["refresh"]},
            format="json",
        )
        self.assertEqual(refresh_resp.status_code, status.HTTP_200_OK)
        self.assertIn("access", refresh_resp.data)

    def test_login_rejects_invalid_credentials(self):
        User.objects.create_user(
            username="alice",
            email="alice@example.com",
            password="StrongPassword!123",
        )
        response = self.client.post(
            self.login_url,
            {"username": "alice", "password": "WrongPassword"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_protected_endpoint_requires_token_and_blocks_role_change(self):
        unauth = self.client.get(self.me_url)
        self.assertEqual(unauth.status_code, status.HTTP_401_UNAUTHORIZED)

        user = User.objects.create_user(
            username="alice",
            email="alice@example.com",
            password="StrongPassword!123",
            role=User.Role.ENGINEER,
        )
        self.client.force_authenticate(user=user)
        resp = self.client.patch(
            self.me_url,
            {"first_name": "Alicia", "role": User.Role.ADMIN},
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        user.refresh_from_db()
        self.assertEqual(user.first_name, "Alicia")
        self.assertEqual(user.role, User.Role.ENGINEER)


class TeamAPITests(APITestCase):
    def setUp(self):
        self.engineer = User.objects.create_user(
            username="eng1",
            email="eng1@example.com",
            password="StrongPassword!123",
            role=User.Role.ENGINEER,
        )
        self.viewer = User.objects.create_user(
            username="viewer1",
            email="viewer1@example.com",
            password="StrongPassword!123",
            role=User.Role.VIEWER,
        )

    def test_team_list_authorized_and_no_passwords(self):
        self.client.force_authenticate(user=self.engineer)
        resp = self.client.get("/api/team/")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data["count"], 2)
        for member in resp.data["results"]:
            self.assertNotIn("password", member)

    def test_viewer_cannot_access_team_endpoints(self):
        self.client.force_authenticate(user=self.viewer)
        resp = self.client.get("/api/team/")
        self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN)
