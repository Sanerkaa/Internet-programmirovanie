from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

from catalog.api import manager_router as manager_parts
from orders.api import manager_router as manager_orders

api_manager = [
    path("", include(manager_orders.urls)),
    path("", include(manager_parts.urls)),
    path("reports/", include("reports.api")),
]

urlpatterns = [
    path("api/auth/", include("accounts.api")),
    path("api/catalog/", include("catalog.api")),
    path("api/garage/", include("garage.api")),
    path("api/orders/", include("orders.api")),
    path("api/manager/", include(api_manager)),
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="docs"),
    path("admin/", admin.site.urls),
    path("accounts/", include("accounts.urls")),
    path("garage/", include("garage.urls")),
    path("cart/", include("cart.urls")),
    path("orders/", include("orders.urls")),
    path("reports/", include("reports.urls")),
    path("", include("catalog.urls")),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
