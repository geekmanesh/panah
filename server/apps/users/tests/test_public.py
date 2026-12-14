from __future__ import annotations

import pytest

from apps.users.public import get_active_user

pytestmark = pytest.mark.django_db


def test_get_active_user(user):
    assert get_active_user(user.id) == user


def test_get_active_user_missing():
    assert get_active_user(0) is None


def test_get_active_user_inactive(user):
    user.is_active = False
    user.save(update_fields=["is_active"])
    assert get_active_user(user.id) is None
