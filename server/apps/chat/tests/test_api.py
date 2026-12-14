# ruff: noqa: S105
import pytest
from rest_framework import status
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken

from apps.chat.services import create_group
from apps.users.models import User

pytestmark = pytest.mark.django_db

PASSWORD = "Sup3r-secret-pass"


def _user(username: str) -> User:
    return User.objects.create_user(username=username, password=PASSWORD, email="")


def _client(user: User) -> APIClient:
    client = APIClient()
    access = AccessToken.for_user(user)
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
    return client


def test_room_list_starts_empty():
    user = _user("alice")
    response = _client(user).get("/api/rooms/")
    assert response.status_code == status.HTTP_200_OK
    assert response.data == []


def test_create_group_and_send_message():
    user = _user("alice")
    client = _client(user)
    created = client.post("/api/rooms/", {"title": "General"}, format="json")
    assert created.status_code == status.HTTP_201_CREATED
    room_id = created.data["id"]

    sent = client.post(
        f"/api/rooms/{room_id}/messages/",
        {"client_id": "c1", "body": "hello"},
        format="json",
    )
    assert sent.status_code == status.HTTP_201_CREATED
    assert sent.data["sequence"] == 1
    assert sent.data["sender"] == {"username": "alice"}

    again = client.post(
        f"/api/rooms/{room_id}/messages/",
        {"client_id": "c1", "body": "hello"},
        format="json",
    )
    assert again.status_code == status.HTTP_201_CREATED
    assert again.data["id"] == sent.data["id"]

    history = client.get(f"/api/rooms/{room_id}/messages/")
    assert history.status_code == status.HTTP_200_OK
    assert len(history.data["results"]) == 1


def test_non_member_cannot_read_or_send():
    owner = _user("alice")
    outsider = _user("bob")
    room = create_group(owner=owner, title="Private")
    client = _client(outsider)

    history = client.get(f"/api/rooms/{room.id}/messages/")
    assert history.status_code == status.HTTP_403_FORBIDDEN

    sent = client.post(
        f"/api/rooms/{room.id}/messages/",
        {"client_id": "c1", "body": "nope"},
        format="json",
    )
    assert sent.status_code == status.HTTP_403_FORBIDDEN
