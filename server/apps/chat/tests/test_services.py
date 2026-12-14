# ruff: noqa: S106
import pytest

from apps.chat.services import create_direct_room
from apps.users.models import User

pytestmark = pytest.mark.django_db


def test_direct_room_is_unique_per_pair():
    alice = User.objects.create_user(username="alice", password="Sup3r-secret-pass")
    bob = User.objects.create_user(username="bob", password="Sup3r-secret-pass")
    first = create_direct_room(user_a=alice, user_b=bob)
    second = create_direct_room(user_a=bob, user_b=alice)
    assert first.id == second.id
    member_count = first.memberships.count()
    assert member_count == len(("alice", "bob"))
