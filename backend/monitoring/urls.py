from django.urls import path

from .views import MonitoringHealthView

urlpatterns = [
    path(
        "monitoring/health/",
        MonitoringHealthView.as_view(),
        name="internal-monitoring-health",
    ),
]
