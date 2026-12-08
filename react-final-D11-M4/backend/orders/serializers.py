from rest_framework import serializers

from cart.cart import CartLine
from catalog.models import Part

from .models import Order, OrderItem
from .services import ALLOWED_TRANSITIONS, OutOfStockError, incompatible_parts, place_order


class OrderItemSerializer(serializers.ModelSerializer):
    part_id = serializers.IntegerField()
    name = serializers.CharField(source="part.name", read_only=True)
    article = serializers.CharField(source="part.article", read_only=True)
    quantity = serializers.IntegerField(min_value=1, max_value=99)

    class Meta:
        model = OrderItem
        fields = ["part_id", "name", "article", "price", "quantity"]
        read_only_fields = ["price"]


class OrderSerializer(serializers.ModelSerializer):
    """Заказ покупателя. Клиент присылает только выбор: запчасти, количество и получателя.
    Цены, суммы и статус считает сервер."""

    items = OrderItemSerializer(many=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    total_price = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    can_be_cancelled = serializers.BooleanField(read_only=True)
    confirm_incompatible = serializers.BooleanField(
        write_only=True,
        default=False,
        help_text="Покупатель подтвердил запчасти, не подходящие к машинам из гаража",
    )

    class Meta:
        model = Order
        fields = [
            "id", "status", "status_display", "full_name", "phone", "address", "comment",
            "created_at", "items", "total_price", "can_be_cancelled", "confirm_incompatible",
        ]
        read_only_fields = ["status", "created_at"]

    def validate_items(self, items):
        if not items:
            raise serializers.ValidationError("Корзина пуста.")
        ids = [item["part_id"] for item in items]
        if len(ids) != len(set(ids)):
            raise serializers.ValidationError("Запчасть повторяется в заказе.")
        parts = (
            Part.objects.filter(is_active=True)
            .prefetch_related("compatible_models")
            .in_bulk(ids)
        )
        missing = sorted(set(ids) - set(parts))
        if missing:
            raise serializers.ValidationError(f"Запчастей с id {missing} нет в каталоге.")
        return [CartLine(parts[item["part_id"]], item["quantity"]) for item in items]

    def validate(self, attrs):
        # бизнес-правило Д11: несовместимые с гаражом запчасти — только с подтверждением
        user = self.context["request"].user
        unfit = incompatible_parts(user, [line.part for line in attrs["items"]])
        if unfit and not attrs["confirm_incompatible"]:
            names = ", ".join(f"«{part.name}»" for part in unfit)
            raise serializers.ValidationError(
                {
                    "confirm_incompatible": [
                        f"Не подходят ни к одному автомобилю из вашего гаража: {names}. "
                        "Подтвердите, что заказываете их сознательно."
                    ]
                }
            )
        return attrs

    def create(self, validated_data):
        cart_lines = validated_data.pop("items")
        validated_data.pop("confirm_incompatible")
        try:
            return place_order(self.context["request"].user, validated_data, cart_lines)
        except OutOfStockError as error:
            raise serializers.ValidationError({"items": [str(error)]})


class ManagerOrderSerializer(serializers.ModelSerializer):
    """Заказ в рабочем месте менеджера: покупатель и допустимые переходы статуса."""

    items = OrderItemSerializer(many=True, read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    total_price = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    customer = serializers.CharField(source="user.username", read_only=True)
    allowed_transitions = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            "id", "status", "status_display", "customer", "full_name", "phone", "address",
            "comment", "created_at", "items", "total_price", "allowed_transitions",
        ]
        read_only_fields = fields

    def get_allowed_transitions(self, order) -> list[dict]:
        return [
            {"status": status.value, "label": status.label}
            for status in ALLOWED_TRANSITIONS[Order.Status(order.status)]
        ]


class TransitionSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=Order.Status.choices)
