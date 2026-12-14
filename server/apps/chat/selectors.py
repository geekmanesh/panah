from __future__ import annotations

from typing import TYPE_CHECKING

from apps.chat.exceptions import NotMemberError
from apps.chat.models import Message
from apps.chat.models import Room
from apps.chat.models import RoomMember
from apps.chat.services import NOT_MEMBER

if TYPE_CHECKING:
    from apps.users.models import User


def rooms_for_user(user: User):
    return (
        Room.objects.filter(memberships__user=user)
        .distinct()
        .order_by("-created_at")
    )


def require_member(*, user: User, room_id: object) -> None:
    if not RoomMember.objects.filter(room_id=room_id, user=user).exists():
        raise NotMemberError(NOT_MEMBER)


def message_page(
    *,
    user: User,
    room_id: object,
    after_sequence: int | None,
    before_sequence: int | None,
    limit: int,
) -> list[Message]:
    require_member(user=user, room_id=room_id)
    queryset = Message.objects.filter(room_id=room_id).select_related("sender")
    if after_sequence is not None:
        queryset = queryset.filter(sequence__gt=after_sequence).order_by("sequence")
    elif before_sequence is not None:
        queryset = queryset.filter(sequence__lt=before_sequence).order_by("-sequence")
    else:
        queryset = queryset.order_by("-sequence")
    return list(queryset[:limit])
