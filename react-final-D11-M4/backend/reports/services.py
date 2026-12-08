"""Отчёты для менеджера. Все расчёты — агрегатами в базе данных."""

from django.db.models import Count, DecimalField, ExpressionWrapper, F, Sum
from django.db.models.functions import TruncDate

from orders.models import Order, OrderItem

LINE_TOTAL = ExpressionWrapper(
    F("price") * F("quantity"), output_field=DecimalField(max_digits=12, decimal_places=2)
)


def orders_in_period(date_from, date_to):
    return Order.objects.filter(created_at__date__gte=date_from, created_at__date__lte=date_to)


def sold_items(date_from, date_to):
    """Позиции заказов за период без отменённых заказов."""
    return OrderItem.objects.filter(
        order__in=orders_in_period(date_from, date_to).exclude(status=Order.Status.CANCELLED)
    )


def revenue_by_day(date_from, date_to):
    return (
        sold_items(date_from, date_to)
        .annotate(day=TruncDate("order__created_at"))
        .values("day")
        .annotate(revenue=Sum(LINE_TOTAL), orders=Count("order", distinct=True))
        .order_by("day")
    )


def orders_by_status(date_from, date_to):
    counts = dict(
        orders_in_period(date_from, date_to)
        .values_list("status")
        .annotate(count=Count("id"))
    )
    return [(label, counts.get(value, 0)) for value, label in Order.Status.choices]


def top_parts(date_from, date_to, limit=10):
    return (
        sold_items(date_from, date_to)
        .values("part__article", "part__name")
        .annotate(revenue=Sum(LINE_TOTAL), quantity=Sum("quantity"))
        .order_by("-revenue")[:limit]
    )


def totals(date_from, date_to):
    return sold_items(date_from, date_to).aggregate(
        revenue=Sum(LINE_TOTAL), orders=Count("order", distinct=True)
    )
