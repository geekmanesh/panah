# ruff: noqa: S106
import pytest
from asgiref.sync import async_to_sync
from channels.testing.websocket import WebsocketCommunicator
from rest_framework_simplejwt.tokens import AccessToken

from apps.chat.services import create_group
from apps.users.models import User
from config.asgi import application

pytestmark = pytest.mark.django_db(transaction=True)


def _user(username: str) -> User:
    return User.objects.create_user(
        username=username,
        password="Sup3r-secret-pass",
        email="",
    )


def test_websocket_auth_and_send():
    user = _user("alice")
    room = create_group(owner=user, title="General")
    token = str(AccessToken.for_user(user))

    async def run() -> None:
        communicator = WebsocketCommunicator(application, "/ws/chat/")
        connected, _subprotocol = await communicator.connect()
        assert connected
        await communicator.send_json_to(
            {"type": "auth", "payload": {"access_token": token}},
        )
        authed = await communicator.receive_json_from()
        assert authed["type"] == "auth.ok"
        assert authed["payload"]["username"] == "alice"
        await communicator.send_json_to(
            {
                "type": "message.send",
                "payload": {
                    "room_id": str(room.id),
                    "client_id": "c1",
                    "body": "hello",
                },
            },
        )
        ack = await communicator.receive_json_from()
        assert ack["type"] == "message.ack"
        assert ack["payload"]["client_id"] == "c1"
        event = await communicator.receive_json_from()
        assert event["type"] == "message.new"
        assert event["payload"]["body"] == "hello"
        await communicator.disconnect()

    async_to_sync(run)()


def test_websocket_rejects_missing_token():
    async def run() -> None:
        communicator = WebsocketCommunicator(application, "/ws/chat/")
        connected, _subprotocol = await communicator.connect()
        assert connected
        await communicator.send_json_to(
            {"type": "auth", "payload": {"access_token": "not-a-jwt"}},
        )
        failed = await communicator.receive_json_from()
        assert failed["type"] == "auth.error"
        await communicator.disconnect()

    async_to_sync(run)()
