from __future__ import annotations

from typing import TYPE_CHECKING

from django.core.cache import cache
from django.db import transaction

from apps.chat.constants import MAX_BODY_LENGTH
from apps.chat.constants import MAX_ROOMS_PER_USER
from apps.chat.constants import MAX_SENDS_PER_MINUTE
from apps.chat.exceptions import NotMemberError
from apps.chat.exceptions import RateLimitedError
from apps.chat.exceptions import ValidationChatError
from apps.chat.models import MemberRole
from apps.chat.models import Message
from apps.chat.models import Room
from apps.chat.models import RoomKind
from apps.chat.models import RoomMember

if TYPE_CHECKING:
    from apps.users.models import User

CLIENT_ID_MAX_LENGTH = 64
TITLE_REQUIRED = "Title is required."
ROOM_LIMIT = "Room limit reached."
SELF_DIRECT = "Choose another user."
TOO_MANY = "Too many messages."
CLIENT_ID_REQUIRED = "client_id is required."
BODY_INVALID = "Message body is empty or too long."
NOT_MEMBER = "Not a room member."
CLIENT_ID_USED = "client_id was already used."


def create_group(*, owner: User, title: str) -> Room:
    cleaned = title.strip()
    if not cleaned:
        raise ValidationChatError(TITLE_REQUIRED)
    room_count = RoomMember.objects.filter(user=owner).count()
    if room_count >= MAX_ROOMS_PER_USER:
        raise ValidationChatError(ROOM_LIMIT)
    room = Room.objects.create(kind=RoomKind.GROUP, title=cleaned)
    RoomMember.objects.create(room=room, user=owner, role=MemberRole.ADMIN)
    return room


def create_direct_room(*, user_a: User, user_b: User) -> Room:
    if user_a.id == user_b.id:
        raise ValidationChatError(SELF_DIRECT)
    low, high = sorted((user_a.id, user_b.id))
    key = f"{low}:{high}"
    room, created = Room.objects.get_or_create(
        direct_key=key,
        defaults={"kind": RoomKind.DIRECT},
    )
    if created:
        RoomMember.objects.bulk_create(
            [
                RoomMember(room=room, user=user_a, role=MemberRole.MEMBER),
                RoomMember(room=room, user=user_b, role=MemberRole.MEMBER),
            ],
        )
    return room


def _enforce_send_rate(user_id: int) -> None:
    key = f"chat-send:{user_id}"
    if cache.add(key, 1, timeout=60):
        return
    try:
        count = cache.incr(key)
    except ValueError:
        cache.set(key, 1, timeout=60)
        return
    if count > MAX_SENDS_PER_MINUTE:
        raise RateLimitedError(TOO_MANY)


def send_message(
    *,
    sender: User,
    room_id: object,
    client_id: str,
    body: str,
) -> tuple[Message, bool]:
    cleaned_client_id = client_id.strip()
    if not cleaned_client_id or len(cleaned_client_id) > CLIENT_ID_MAX_LENGTH:
        raise ValidationChatError(CLIENT_ID_REQUIRED)
    if not body or len(body) > MAX_BODY_LENGTH:
        raise ValidationChatError(BODY_INVALID)
    if not RoomMember.objects.filter(room_id=room_id, user=sender).exists():
        raise NotMemberError(NOT_MEMBER)
    existing = (
        Message.objects.select_related("sender")
        .filter(sender=sender, client_id=cleaned_client_id)
        .first()
    )
    if existing is not None:
        if str(existing.room_id) != str(room_id):
            raise ValidationChatError(CLIENT_ID_USED)
        return existing, False
    _enforce_send_rate(sender.id)
    with transaction.atomic():
        room = Room.objects.select_for_update().get(pk=room_id)
        room.message_sequence += 1
        room.save(update_fields=["message_sequence"])
        message = Message.objects.create(
            room=room,
            sender=sender,
            sequence=room.message_sequence,
            client_id=cleaned_client_id,
            body=body,
        )
    return message, True
