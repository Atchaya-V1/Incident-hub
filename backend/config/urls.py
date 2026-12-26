from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularRedocView,
    SpectacularSwaggerView,
)

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui"),
    path("api/redoc/", SpectacularRedocView.as_view(url_name="schema"), name="redoc"),
    path("api/auth/", include("accounts.urls")),
    path("api/", include("accounts.team_urls")),
    path("api/", include("core.urls")),
    path("api/", include("services.urls")),
    path("api/internal/", include("services.internal_urls")),
    path("api/internal/", include("monitoring.urls")),
    path("api/", include("alerts.urls")),
    path("api/", include("incidents.urls")),
]