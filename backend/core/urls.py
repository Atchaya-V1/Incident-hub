from django.urls import path
from .views import DashboardView, health_check


urlpatterns = [
    path("health/", health_check, name="health-check"),
    path("dashboard/", DashboardView.as_view(), name="dashboard"),
]