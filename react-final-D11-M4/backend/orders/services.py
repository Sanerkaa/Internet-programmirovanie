from django.db import transaction
from django.db.models import F

from catalog.models import Part

from .models import Order, OrderItem


class OutOfStockError(Exception):
    """Запчастей на складе меньше, чем в корзине."""


def incompatible_parts(user, parts):
    """Запчасти, которые не подходят ни к одному автомобилю из гаража покупателя.

    Универсальные запчасти подходят всем. Если гараж пуст, проверять не с чем:
    возвращается пустой список, а checkout предлагает добавить автомобиль.
    """
    cars = list(user.garage_cars.select_related("car_model"))
    if not cars:
        return []
    return [
        part
        for part in parts
        if not any(part.fits(car.car_model, car.year) for car in cars)
    ]


@transaction.atomic
def place_order(user, order_data, cart_lines):
    """Создаёт заказ из строк корзины и списывает запчасти со склада.

    order_data — проверенные данные получателя (full_name, phone, address, comment):
    из формы сайта или из сериализатора API.
    Всё выполняется в одной транзакции: если какой-то запчасти не хватает,
    не сохранится ни заказ, ни его позиции, ни изменения остатков.
    """
    part_ids = [line.part.pk for line in cart_lines]
    parts = Part.objects.select_for_update().in_bulk(part_ids)

    order = Order.objects.create(user=user, **order_data)

    for line in cart_lines:
        part = parts[line.part.pk]
        if part.stock < line.quantity:
            raise OutOfStockError(
                f"Запчасти «{part.name}» на складе {part.stock} шт., "
                f"а в корзине {line.quantity}."
            )
        OrderItem.objects.create(
            order=order, part=part, price=part.price, quantity=line.quantity
        )
        Part.objects.filter(pk=part.pk).update(stock=F("stock") - line.quantity)

    return order


# Допустимые переходы статусов — в одном месте: их проверяет сервер,
# а API отдаёт их React-клиенту, чтобы показать только нужные кнопки.
ALLOWED_TRANSITIONS = {
    Order.Status.NEW: [Order.Status.CONFIRMED, Order.Status.CANCELLED],
    Order.Status.CONFIRMED: [Order.Status.SHIPPED, Order.Status.CANCELLED],
    Order.Status.SHIPPED: [Order.Status.DONE],
    Order.Status.DONE: [],
    Order.Status.CANCELLED: [],
}


class InvalidTransitionError(Exception):
    """Недопустимая смена статуса заказа."""


def change_status(order, new_status):
    """Переводит заказ в новый статус, если переход допустим; отмена возвращает остатки."""
    if new_status not in ALLOWED_TRANSITIONS[order.status]:
        raise InvalidTransitionError(
            f"Заказ №{order.pk} нельзя перевести из статуса «{order.get_status_display()}» "
            f"в «{Order.Status(new_status).label}»."
        )
    if new_status == Order.Status.CANCELLED:
        cancel_order(order)
    else:
        order.status = new_status
        order.save(update_fields=["status", "updated_at"])
    return order


@transaction.atomic
def cancel_order(order):
    """Отменяет заказ и возвращает запчасти на склад."""
    for item in order.items.all():
        Part.objects.filter(pk=item.part_id).update(stock=F("stock") + item.quantity)
    order.status = Order.Status.CANCELLED
    order.save(update_fields=["status", "updated_at"])
