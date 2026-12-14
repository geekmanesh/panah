from django.conf import settings
from django.urls import path
from rest_framework.routers import DefaultRouter
from rest_framework.routers import SimpleRouter

from apps.chat.api.views import MessageListCreateView
from apps.chat.api.views import RoomListCreateView
from apps.users.api.auth import LoginView
from apps.users.api.auth import LogoutView
from apps.users.api.auth import RefreshView
from apps.users.api.auth import RegisterView
from apps.users.api.views import UserViewSet
from config.health import HealthView

router = DefaultRouter() if settings.DEBUG else SimpleRouter()

router.register("users", UserViewSet)


app_name = "api"
urlpatterns = [
    path("health/", HealthView.as_view(), name="health"),
    path("auth/register/", RegisterView.as_view(), name="auth-register"),
    path("auth/login/", LoginView.as_view(), name="auth-login"),
    path("auth/refresh/", RefreshView.as_view(), name="auth-refresh"),
    path("auth/logout/", LogoutView.as_view(), name="auth-logout"),
    path("rooms/", RoomListCreateView.as_view(), name="room-list"),
    path(
        "rooms/<uuid:room_id>/messages/",
        MessageListCreateView.as_view(),
        name="room-messages",
    ),
    *router.urls,
]
