"""URL configuration for fec_storage project."""

from django.contrib import admin
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from core.views import (
    BusinessUnitViewSet,
    DashboardStatsView,
    FECFileViewSet,
    SirenBusinessUnitViewSet,
    SirenViewSet,
    UserViewSet,
)

router = DefaultRouter()
router.register("business-units", BusinessUnitViewSet, basename="business-unit")
router.register("sirens", SirenViewSet, basename="siren")
router.register(
    "siren-business-units",
    SirenBusinessUnitViewSet,
    basename="siren-business-unit",
)
router.register("users", UserViewSet, basename="user")
router.register("fecfiles", FECFileViewSet, basename="fecfile")

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/dashboard/stats/", DashboardStatsView.as_view(), name="dashboard-stats"),
    path("api/", include(router.urls)),
]
