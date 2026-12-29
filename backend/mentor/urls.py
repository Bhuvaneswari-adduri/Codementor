# pyrefly: ignore[missing-import]
from django.urls import path
from .views import (
    SessionDetailView,
    SessionListCreateView,
    SessionPracticeGenerateView,
)

urlpatterns = [
    path("sessions/", SessionListCreateView.as_view(), name="session-list-create"),
    path("sessions/<int:pk>/", SessionDetailView.as_view(), name="session-detail"),
    path(
        "sessions/<int:pk>/practice/",
        SessionPracticeGenerateView.as_view(),
        name="session-practice-generate",
    ),
]
