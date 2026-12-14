from rest_framework import serializers

from apps.chat.models import Message
from apps.chat.models import Room


class RoomSerializer(serializers.ModelSerializer[Room]):
    class Meta:
        model = Room
        fields = ["id", "kind", "title", "created_at"]


class RoomCreateSerializer(serializers.Serializer[dict[str, str]]):
    title = serializers.CharField(max_length=255)


class MessageCreateSerializer(serializers.Serializer[dict[str, str]]):
    client_id = serializers.CharField(max_length=64)
    body = serializers.CharField(allow_blank=False, trim_whitespace=False)


class SenderSerializer(serializers.Serializer[dict[str, str]]):
    username = serializers.CharField()


class MessageSerializer(serializers.ModelSerializer[Message]):
    room_id = serializers.UUIDField(source="room.id")
    sender = serializers.SerializerMethodField()

    class Meta:
        model = Message
        fields = ["id", "room_id", "sender", "sequence", "body", "created_at"]

    def get_sender(self, obj: Message) -> dict[str, str]:
        return {"username": obj.sender.username}
