from django.contrib import admin

from apps.chat.models import Message
from apps.chat.models import Room
from apps.chat.models import RoomMember


@admin.register(Room)
class RoomAdmin(admin.ModelAdmin):
    list_display = ("id", "kind", "title", "created_at")
    search_fields = ("title", "direct_key")


@admin.register(RoomMember)
class RoomMemberAdmin(admin.ModelAdmin):
    list_display = ("room", "user", "role", "joined_at")
    raw_id_fields = ("room", "user")


@admin.register(Message)
class MessageAdmin(admin.ModelAdmin):
    list_display = ("room", "sender", "sequence", "created_at")
    raw_id_fields = ("room", "sender")
