from __future__ import annotations

import asyncio
import json
from typing import TYPE_CHECKING
from typing import Any
from uuid import UUID

from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncWebsocketConsumer
from django.contrib.auth.models import AnonymousUser
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import AccessToken

from apps.chat.constants import WS_AUTH_TIMEOUT_SECONDS
from apps.chat.exceptions import ChatError
from apps.chat.exceptions import UnauthorizedChatError
from apps.chat.models import Room
from apps.chat.services import send_message
from apps.users.public import get_active_user

if TYPE_CHECKING:
    from apps.users.models import User

UNAUTHORIZED = "unauthorized"
BAD_PAYLOAD = "Bad payload"
UNKNOWN_EVENT = "Unknown event"


def user_from_access_token(token: str) -> User:
    try:
        access = AccessToken(token)
    except TokenError as exc:
        raise UnauthorizedChatError(UNAUTHORIZED) from exc
    user = get_active_user(access.get("user_id"))
    if user is None:
        raise UnauthorizedChatError(UNAUTHORIZED)
    return user


def room_ids_for_user(user: User) -> list[str]:
    return [
        str(room_id)
        for room_id in Room.objects.filter(memberships__user=user).values_list(
            "id",
            flat=True,
        )
    ]


def message_payload(message: Any) -> dict[str, Any]:
    return {
        "id": str(message.id),
        "room_id": str(message.room_id),
        "sender": {"username": message.sender.username},
        "sequence": message.sequence,
        "client_id": message.client_id,
        "body": message.body,
        "created_at": message.created_at.isoformat().replace("+00:00", "Z"),
    }


class ChatConsumer(AsyncWebsocketConsumer):
    async def connect(self) -> None:
        self.user: User | AnonymousUser = AnonymousUser()
        self.authed = False
        self.room_groups: list[str] = []
        await self.accept()
        self._auth_timeout = asyncio.create_task(self._close_if_unauthed())

    async def disconnect(self, code: int) -> None:
        self._cancel_auth_timeout()
        for group in self.room_groups:
            await self.channel_layer.group_discard(group, self.channel_name)

    async def receive(self, text_data: str) -> None:
        try:
            frame = json.loads(text_data)
        except json.JSONDecodeError:
            await self._error("validation_error", BAD_PAYLOAD)
            return
        if not isinstance(frame, dict):
            await self._error("validation_error", BAD_PAYLOAD)
            return
        event_type = frame.get("type")
        payload = frame.get("payload") if isinstance(frame.get("payload"), dict) else {}
        request_id = frame.get("request_id")
        if event_type == "ping":
            await self._send_event("pong", {}, request_id)
            return
        if event_type == "auth":
            await self._authenticate(str(payload.get("access_token", "")), request_id)
            return
        if not self.authed:
            await self._error("unauthorized", UNAUTHORIZED, request_id)
            return
        if event_type == "message.send":
            await self._send_message(payload, request_id)
            return
        await self._error("validation_error", UNKNOWN_EVENT, request_id)

    async def message_new(self, event: dict[str, Any]) -> None:
        await self._send_event("message.new", event["payload"])

    async def _authenticate(self, token: str, request_id: str | None) -> None:
        try:
            user = await database_sync_to_async(user_from_access_token)(token)
        except UnauthorizedChatError:
            await self._send_event(
                "auth.error",
                {"code": "unauthorized", "message": UNAUTHORIZED},
                request_id,
            )
            await self.close(code=4401)
            return
        self.user = user
        self.authed = True
        self._cancel_auth_timeout()
        room_ids = await database_sync_to_async(room_ids_for_user)(user)
        for room_id in room_ids:
            group = f"room.{room_id}"
            await self.channel_layer.group_add(group, self.channel_name)
            self.room_groups.append(group)
        await self._send_event("auth.ok", {"username": user.username}, request_id)

    async def _send_message(
        self,
        payload: dict[str, Any],
        request_id: str | None,
    ) -> None:
        room_id = payload.get("room_id")
        client_id = payload.get("client_id")
        body = payload.get("body")
        try:
            UUID(str(room_id))
        except (TypeError, ValueError):
            await self._error("validation_error", BAD_PAYLOAD, request_id)
            return
        if not isinstance(client_id, str) or not isinstance(body, str):
            await self._error("validation_error", BAD_PAYLOAD, request_id)
            return
        try:
            message, created = await database_sync_to_async(send_message)(
                sender=self.user,
                room_id=room_id,
                client_id=client_id,
                body=body,
            )
        except ChatError as exc:
            await self._error(exc.code, exc.detail, request_id)
            return
        ack = {
            "client_id": message.client_id,
            "message_id": str(message.id),
            "sequence": message.sequence,
            "created_at": message.created_at.isoformat().replace("+00:00", "Z"),
        }
        await self._send_event("message.ack", ack, request_id)
        if created:
            await self.channel_layer.group_send(
                f"room.{message.room_id}",
                {"type": "message.new", "payload": message_payload(message)},
            )

    async def _close_if_unauthed(self) -> None:
        try:
            await asyncio.sleep(WS_AUTH_TIMEOUT_SECONDS)
        except asyncio.CancelledError:
            return
        if not self.authed:
            await self.close(code=4401)

    def _cancel_auth_timeout(self) -> None:
        task = getattr(self, "_auth_timeout", None)
        if task is not None:
            task.cancel()

    async def _error(
        self,
        code: str,
        message: str,
        request_id: str | None = None,
    ) -> None:
        await self._send_event(
            "error",
            {"code": code, "message": message},
            request_id,
        )

    async def _send_event(
        self,
        event_type: str,
        payload: dict[str, Any],
        request_id: str | None = None,
    ) -> None:
        frame: dict[str, Any] = {"type": event_type, "payload": payload}
        if request_id:
            frame["request_id"] = request_id
        await self.send(text_data=json.dumps(frame))
