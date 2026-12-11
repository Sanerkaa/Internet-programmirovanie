from django.urls import path
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import generics, serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from catalog.models import Part
from orders.services import incompatible_parts

from .models import GarageCar


class GarageCarSerializer(serializers.ModelSerializer):
    title = serializers.CharField(source="__str__", read_only=True)

    class Meta:
        model = GarageCar
        fields = ["id", "car_model", "year", "title"]

    def validate(self, attrs):
        # правило домена: год выпуска должен попадать в годы модели
        car_model, year = attrs["car_model"], attrs["year"]
        if not car_model.covers_year(year):
            raise serializers.ValidationError(
                {
                    "year": [
                        f"{car_model.make} {car_model.name} выпускалась "
                        f"с {car_model.year_from} по {car_model.year_to} год."
                    ]
                }
            )
        user = self.context["request"].user
        if GarageCar.objects.filter(user=user, car_model=car_model, year=year).exists():
            raise serializers.ValidationError(
                {"car_model": ["Этот автомобиль уже есть в гараже."]}
            )
        return attrs


@extend_schema(summary="Мой гараж: список и добавление автомобиля")
class GarageList(generics.ListCreateAPIView):
    serializer_class = GarageCarSerializer

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return GarageCar.objects.none()
        return self.request.user.garage_cars.select_related("car_model__make")

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


@extend_schema(summary="Удалить автомобиль из гаража (чужой — 404)")
class GarageDetail(generics.DestroyAPIView):
    serializer_class = GarageCarSerializer

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):  # схема OpenAPI строится без пользователя
            return GarageCar.objects.none()
        return self.request.user.garage_cars.all()


@extend_schema(
    summary="Какие запчасти не подходят ни к одной машине из гаража",
    description="Подсказка для корзины до оформления заказа (бизнес-правило Д11).",
    request=inline_serializer(
        "GarageCheckRequest", {"part_ids": serializers.ListField(child=serializers.IntegerField())}
    ),
    responses=inline_serializer(
        "GarageCheckResponse",
        {
            "has_garage": serializers.BooleanField(),
            "incompatible": serializers.ListField(child=serializers.IntegerField()),
        },
    ),
)
class GarageCheck(APIView):
    def post(self, request):
        ids = [i for i in request.data.get("part_ids", []) if isinstance(i, int)]
        parts = Part.objects.filter(pk__in=ids).prefetch_related("compatible_models")
        return Response(
            {
                "has_garage": request.user.garage_cars.exists(),
                "incompatible": [part.pk for part in incompatible_parts(request.user, parts)],
            }
        )


urlpatterns = [
    path("", GarageList.as_view(), name="garage"),
    path("<int:pk>/", GarageDetail.as_view(), name="garage-car"),
    path("check/", GarageCheck.as_view(), name="garage-check"),
]
