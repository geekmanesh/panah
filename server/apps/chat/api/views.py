from __future__ import annotations

from typing import TYPE_CHECKING
from typing import Any

from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.chat.api.serializers import MessageCreateSerializer
from apps.chat.api.serializers import MessageSerializer
from apps.chat.api.serializers import RoomCreateSerializer
from apps.chat.api.serializers import RoomSerializer
from apps.chat.exceptions import ChatError
from apps.chat.selectors import message_page
from apps.chat.selectors import rooms_for_user
from apps.chat.services import create_group
from apps.chat.services import send_message

if TYPE_CHECKING:
    from rest_framework.request import Request


def _chat_error(exc: ChatError) -> Response:
    return Response({"detail": exc.detail}, status=exc.status_code)


class RoomListCreateView(APIView):
    def get(self, request: Request) -> Response:
        rooms = rooms_for_user(request.user)
        return Response(RoomSerializer(rooms, many=True).data)

    def post(self, request: Request) -> Response:
        serializer = RoomCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            room = create_group(
                owner=request.user,
                title=serializer.validated_data["title"],
            )
        except ChatError as exc:
            return _chat_error(exc)
        return Response(RoomSerializer(room).data, status=status.HTTP_201_CREATED)


class MessageListCreateView(APIView):
    def get(self, request: Request, room_id: Any) -> Response:
        after = _optional_int(request.query_params.get("after_sequence"))
        before = _optional_int(request.query_params.get("before_sequence"))
        limit = _optional_int(request.query_params.get("limit")) or 50
        limit = max(1, min(limit, 100))
        try:
            messages = message_page(
                user=request.user,
                room_id=room_id,
                after_sequence=after,
                before_sequence=before,
                limit=limit,
            )
        except ChatError as exc:
            return _chat_error(exc)
        payload = MessageSerializer(messages, many=True).data
        cursor: dict[str, int | None] = {
            "next_after_sequence": None,
            "next_before_sequence": None,
        }
        if messages:
            sequences = [message.sequence for message in messages]
            if after is not None:
                cursor["next_after_sequence"] = max(sequences)
            else:
                cursor["next_before_sequence"] = min(sequences)
        return Response({"results": payload, **cursor})

    def post(self, request: Request, room_id: Any) -> Response:
        serializer = MessageCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            message, _created = send_message(
                sender=request.user,
                room_id=room_id,
                client_id=serializer.validated_data["client_id"],
                body=serializer.validated_data["body"],
            )
        except ChatError as exc:
            return _chat_error(exc)
        return Response(
            MessageSerializer(message).data,
            status=status.HTTP_201_CREATED,
        )


def _optional_int(value: str | None) -> int | None:
    if value is None or value == "":
        return None
    try:
        return int(value)
    except ValueError:
        return None
