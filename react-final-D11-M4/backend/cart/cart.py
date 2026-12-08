from dataclasses import dataclass

from catalog.models import Part

CART_SESSION_KEY = "cart"


@dataclass
class CartLine:
    part: Part
    quantity: int

    @property
    def total(self):
        return self.part.price * self.quantity


class Cart:
    """Корзина покупателя. Хранится в сессии в виде {"id запчасти": количество}."""

    def __init__(self, request):
        self.session = request.session
        self.items = self.session.get(CART_SESSION_KEY, {})

    def get_quantity(self, part):
        return self.items.get(str(part.pk), 0)

    def add(self, part, quantity=1, replace=False):
        """Добавляет запчасть, но не больше остатка. Возвращает итоговое количество."""
        key = str(part.pk)
        if not replace:
            quantity += self.get_quantity(part)
        quantity = min(quantity, part.stock)
        if quantity > 0:
            self.items[key] = quantity
        else:
            self.items.pop(key, None)
        self.save()
        return quantity

    def remove(self, part):
        self.items.pop(str(part.pk), None)
        self.save()

    def clear(self):
        self.items = {}
        self.save()

    def save(self):
        self.session[CART_SESSION_KEY] = self.items
        self.session.modified = True

    def lines(self):
        parts = Part.objects.filter(pk__in=self.items.keys(), is_active=True)
        return [CartLine(part, self.items[str(part.pk)]) for part in parts]

    def __len__(self):
        return sum(self.items.values())
