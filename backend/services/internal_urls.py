from django.urls import path

from .views import InternalServiceCheckCreateView

urlpatterns = [
    path(
        "services/<int:pk>/checks/",
        InternalServiceCheckCreateView.as_view(),
        name="internal-service-check-create",
    ),
]
