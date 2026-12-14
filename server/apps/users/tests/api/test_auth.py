# ruff: noqa: S105
import pytest
from rest_framework import status
from rest_framework.test import APIClient

pytestmark = pytest.mark.django_db

PASSWORD = "Sup3r-secret-pass"


def test_register_login_refresh_and_logout():
    client = APIClient()
    created = client.post(
        "/api/auth/register/",
        {"username": "Alice_1", "password": PASSWORD},
        format="json",
    )
    assert created.status_code == status.HTTP_201_CREATED
    assert created.data["username"] == "alice_1"
    assert created.data["access"]
    assert created.data["refresh"]

    logged_in = client.post(
        "/api/auth/login/",
        {"username": "ALICE_1", "password": PASSWORD},
        format="json",
    )
    assert logged_in.status_code == status.HTTP_200_OK
    assert logged_in.data["username"] == "alice_1"

    refreshed = client.post(
        "/api/auth/refresh/",
        {"refresh": logged_in.data["refresh"]},
        format="json",
    )
    assert refreshed.status_code == status.HTTP_200_OK
    assert refreshed.data["access"]

    client.credentials(HTTP_AUTHORIZATION=f"Bearer {refreshed.data['access']}")
    logged_out = client.post(
        "/api/auth/logout/",
        {"refresh": refreshed.data["refresh"]},
        format="json",
    )
    assert logged_out.status_code == status.HTTP_204_NO_CONTENT


def test_login_failure_is_generic():
    client = APIClient()
    response = client.post(
        "/api/auth/login/",
        {"username": "missing", "password": PASSWORD},
        format="json",
    )
    assert response.status_code == status.HTTP_401_UNAUTHORIZED
    assert response.data["detail"] == "Invalid credentials"


def test_register_rejects_invalid_username():
    client = APIClient()
    response = client.post(
        "/api/auth/register/",
        {"username": "Bad.Name", "password": PASSWORD},
        format="json",
    )
    assert response.status_code == status.HTTP_400_BAD_REQUEST


def test_health_is_public():
    response = APIClient().get("/api/health/")
    assert response.status_code == status.HTTP_200_OK
    assert response.data == {"status": "ok"}
