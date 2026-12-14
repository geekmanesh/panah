"""Public surface of the identity module.

Other modules call these functions. They do not import ``apps.users.models``.
"""

from __future__ import annotations

from apps.users.models import User


def get_active_user(user_id: int | str | None) -> User | None:
    """Return an active user by primary key, or ``None`` when missing or inactive."""
    if user_id is None or user_id == "":
        return None
    return User.objects.filter(pk=user_id, is_active=True).first()
