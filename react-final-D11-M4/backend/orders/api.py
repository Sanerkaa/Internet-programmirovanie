from django.urls import include, path
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.routers import DefaultRouter

from accounts.permissions import IsManager

from .models import Order
from .serializers import ManagerOrderSerializer, OrderSerializer, TransitionSerializer
from .services import InvalidTransitionError, cancel_order, change_status


@extend_schema_view(
    list=extend_schema(summary="Мои заказы"),
    retrieve=extend_schema(summary="Мой заказ (чужой — 404)"),
    create=extend_schema(summary="Оформить заказ"),
)
class OrderViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    viewsets.GenericViewSet,
):
    serializer_class = OrderSerializer

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):  # схема OpenAPI строится без пользователя
            return Order.objects.none()
        # объектный уровень: покупатель видит только свои заказы, чужой — 404
        return self.request.user.orders.prefetch_related("items__part")

    @extend_schema(summary="Отменить свой заказ, пока он «Новый»", request=None)
    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        order = self.get_object()
        if not order.can_be_cancelled:
            return Response(
                {"detail": f"Заказ в статусе «{order.get_status_display()}» отменить нельзя."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        cancel_order(order)
        return Response(self.get_serializer(order).data)


@extend_schema_view(
    list=extend_schema(
        summary="Все заказы (менеджер)",
        parameters=[OpenApiParameter("status", OpenApiTypes.STR, description="фильтр по статусу")],
    ),
    retrieve=extend_schema(summary="Заказ с допустимыми переходами статуса"),
)
class ManagerOrderViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsManager]
    serializer_class = ManagerOrderSerializer

    def get_queryset(self):
        orders = Order.objects.select_related("user").prefetch_related("items__part")
        status_filter = self.request.query_params.get("status")
        if status_filter:
            orders = orders.filter(status=status_filter)
        return orders

    @extend_schema(
        summary="Сменить статус заказа",
        description="Только допустимые переходы; недопустимый — 400. Отмена возвращает остатки.",
        request=TransitionSerializer,
    )
    @action(detail=True, methods=["post"])
    def transition(self, request, pk=None):
        order = self.get_object()
        data = TransitionSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        try:
            change_status(order, data.validated_data["status"])
        except InvalidTransitionError as error:
            raise serializers.ValidationError({"status": [str(error)]})
        return Response(self.get_serializer(self.get_object()).data)


router = DefaultRouter()
router.register("", OrderViewSet, basename="order")

manager_router = DefaultRouter()
manager_router.register("orders", ManagerOrderViewSet, basename="manager-order")

urlpatterns = [path("", include(router.urls))]
