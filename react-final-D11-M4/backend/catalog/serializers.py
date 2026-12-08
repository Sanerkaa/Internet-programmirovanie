from django.utils.text import slugify
from rest_framework import serializers

from .models import CarModel, Category, Manufacturer, Part


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ["id", "name", "slug"]


class ManufacturerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Manufacturer
        fields = ["id", "name", "country"]


class CarModelSerializer(serializers.ModelSerializer):
    make = serializers.CharField(source="make.name")
    make_id = serializers.IntegerField()

    class Meta:
        model = CarModel
        fields = ["id", "make_id", "make", "name", "year_from", "year_to"]


class PartSerializer(serializers.ModelSerializer):
    """Запчасть в списке каталога."""

    category = serializers.CharField(source="category.name")
    category_slug = serializers.CharField(source="category.slug")
    manufacturer = serializers.CharField(source="manufacturer.name")

    class Meta:
        model = Part
        fields = [
            "id", "name", "slug", "article", "category", "category_slug",
            "manufacturer", "price", "stock", "image", "is_universal",
        ]


class PartDetailSerializer(PartSerializer):
    """Карточка запчасти: описание, совместимость и проверка по гаражу покупателя."""

    compatible_models = serializers.StringRelatedField(many=True)
    garage_fit = serializers.SerializerMethodField()

    class Meta(PartSerializer.Meta):
        fields = PartSerializer.Meta.fields + ["description", "compatible_models", "garage_fit"]

    def get_garage_fit(self, part) -> list[dict]:
        user = self.context["request"].user
        if not user.is_authenticated:
            return []
        return [
            {"car_id": car.pk, "car": str(car), "fits": part.fits(car.car_model, car.year)}
            for car in user.garage_cars.select_related("car_model__make")
        ]


class FormBooleanField(serializers.BooleanField):
    """В multipart-запросе DRF считает отсутствующий флажок равным False (как в HTML-форме).
    Здесь отсутствующее поле получает значение по умолчанию из модели."""

    default_empty_html = serializers.empty


class ManagerPartSerializer(serializers.ModelSerializer):
    """Запчасть в рабочем месте менеджера: создание и редактирование, фото — multipart."""

    slug = serializers.SlugField(required=False)
    is_active = FormBooleanField(default=True)
    is_universal = FormBooleanField(default=False)
    category_name = serializers.CharField(source="category.name", read_only=True)
    manufacturer_name = serializers.CharField(source="manufacturer.name", read_only=True)
    compatible_models = serializers.PrimaryKeyRelatedField(
        many=True, queryset=CarModel.objects.all(), required=False
    )

    class Meta:
        model = Part
        fields = [
            "id", "name", "slug", "article", "description", "price", "stock", "image",
            "is_universal", "is_active", "category", "category_name", "manufacturer",
            "manufacturer_name", "compatible_models", "created_at",
        ]
        read_only_fields = ["created_at"]

    def validate(self, attrs):
        # адрес товара можно не вводить: строим его из артикула
        if not attrs.get("slug") and self.instance is None:
            attrs["slug"] = slugify(attrs.get("article", ""))
        slug = attrs.get("slug")
        others = Part.objects.exclude(pk=getattr(self.instance, "pk", None))
        if slug and others.filter(slug=slug).exists():
            raise serializers.ValidationError({"slug": ["Запчасть с таким адресом уже есть."]})
        return attrs
