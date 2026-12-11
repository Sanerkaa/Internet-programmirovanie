from django.db.models import Q
from django.urls import include, path
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import filters, generics, mixins, permissions, viewsets
from rest_framework.pagination import PageNumberPagination
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.routers import DefaultRouter

from accounts.permissions import IsManager

from .forms import SORT_OPTIONS, CarFilterForm
from .models import CarModel, Category, Manufacturer, Part
from .serializers import (
    CarModelSerializer,
    CategorySerializer,
    ManagerPartSerializer,
    ManufacturerSerializer,
    PartDetailSerializer,
    PartSerializer,
)


class PartPagination(PageNumberPagination):
    page_size = 8
    page_size_query_param = "page_size"
    max_page_size = 100


class LowercaseSearchFilter(filters.SearchFilter):
    """SQLite не переводит кириллицу в нижний регистр, поэтому ищем по search_index —
    название, артикул и описание в нижнем регистре — и приводим к нему запрос."""

    def get_search_terms(self, request):
        return [term.lower() for term in super().get_search_terms(request)]


def filter_by_car(parts, user, params):
    """Совместимость с автомобилем: ?garage=<id машины из гаража> или ?make, ?model, ?year."""
    garage_id = params.get("garage")
    if garage_id and garage_id.isdigit() and user.is_authenticated:
        car = user.garage_cars.filter(pk=garage_id).first()
        if car is None:
            return parts.none()
        params = {"model": car.car_model_id, "year": car.year}
    car_models = CarFilterForm(params).car_models()
    if car_models is None:
        return parts
    return parts.filter(Q(is_universal=True) | Q(compatible_models__in=car_models)).distinct()


CATALOG_PARAMS = [
    OpenApiParameter("category", OpenApiTypes.STR, description="slug категории"),
    OpenApiParameter("manufacturer", OpenApiTypes.INT, description="id производителя"),
    OpenApiParameter("make", OpenApiTypes.INT, description="id марки автомобиля"),
    OpenApiParameter("model", OpenApiTypes.INT, description="id модели автомобиля"),
    OpenApiParameter("year", OpenApiTypes.INT, description="год выпуска автомобиля"),
    OpenApiParameter("garage", OpenApiTypes.INT, description="id автомобиля из своего гаража"),
    OpenApiParameter("in_stock", OpenApiTypes.BOOL, description="1 — только в наличии"),
]


@extend_schema_view(
    list=extend_schema(
        summary="Каталог запчастей",
        description="По 8 на страницу. Поиск ?search= по названию, артикулу и описанию "
        "без учёта регистра; сортировка ?ordering=name | price | -price | -created_at.",
        parameters=CATALOG_PARAMS,
    ),
    retrieve=extend_schema(summary="Карточка запчасти с проверкой по гаражу"),
)
class PartViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [permissions.AllowAny]
    pagination_class = PartPagination
    filter_backends = [LowercaseSearchFilter, filters.OrderingFilter]
    search_fields = ["search_index"]
    ordering_fields = [field.lstrip("-") for field, _ in SORT_OPTIONS.values()]
    ordering = ["name"]

    def get_queryset(self):
        parts = Part.objects.filter(is_active=True).select_related("category", "manufacturer")
        params = self.request.query_params
        if params.get("category"):
            parts = parts.filter(category__slug=params["category"])
        if params.get("manufacturer", "").isdigit():
            parts = parts.filter(manufacturer_id=params["manufacturer"])
        if params.get("in_stock") in ("1", "true"):
            parts = parts.filter(stock__gt=0)
        if self.action == "retrieve":
            parts = parts.prefetch_related("compatible_models__make")
        return filter_by_car(parts, self.request.user, params)

    def get_serializer_class(self):
        return PartDetailSerializer if self.action == "retrieve" else PartSerializer


@extend_schema(summary="Категории")
class CategoryList(generics.ListAPIView):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer
    permission_classes = [permissions.AllowAny]


@extend_schema(summary="Производители")
class ManufacturerList(generics.ListAPIView):
    queryset = Manufacturer.objects.all()
    serializer_class = ManufacturerSerializer
    permission_classes = [permissions.AllowAny]


@extend_schema(summary="Модели автомобилей с маркой и годами выпуска")
class CarModelList(generics.ListAPIView):
    queryset = CarModel.objects.select_related("make")
    serializer_class = CarModelSerializer
    permission_classes = [permissions.AllowAny]


@extend_schema_view(
    list=extend_schema(summary="Все запчасти, включая скрытые (менеджер)"),
    create=extend_schema(summary="Добавить запчасть; фото — multipart/form-data"),
    partial_update=extend_schema(summary="Изменить запчасть или загрузить фото"),
)
class ManagerPartViewSet(
    mixins.ListModelMixin,
    mixins.CreateModelMixin,
    mixins.RetrieveModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    permission_classes = [IsManager]
    serializer_class = ManagerPartSerializer
    parser_classes = [JSONParser, MultiPartParser, FormParser]
    pagination_class = PartPagination
    filter_backends = [LowercaseSearchFilter]
    search_fields = ["search_index"]
    http_method_names = ["get", "post", "patch"]

    def get_queryset(self):
        return (
            Part.objects.select_related("category", "manufacturer")
            .prefetch_related("compatible_models")
            .order_by("-created_at")
        )


router = DefaultRouter()
router.register("parts", PartViewSet, basename="part")

manager_router = DefaultRouter()
manager_router.register("parts", ManagerPartViewSet, basename="manager-part")

urlpatterns = [
    path("categories/", CategoryList.as_view(), name="categories"),
    path("manufacturers/", ManufacturerList.as_view(), name="manufacturers"),
    path("car-models/", CarModelList.as_view(), name="car-models"),
    path("", include(router.urls)),
]
