from decimal import Decimal

from django.test import TestCase
from django.urls import reverse

from accounts.models import User
from catalog.models import CarMake, CarModel, Category, Manufacturer, Part
from garage.models import GarageCar

from .models import Order

ORDER_DATA = {"full_name": "Анна Смирнова", "phone": "+7 913 000-00-00", "address": "Новосибирск"}


class ShopTestData(TestCase):
    @classmethod
    def setUpTestData(cls):
        category = Category.objects.create(name="Тормозная система", slug="brakes")
        manufacturer = Manufacturer.objects.create(name="TRW")
        lada = CarMake.objects.create(name="Lada")
        cls.vesta = CarModel.objects.create(make=lada, name="Vesta", year_from=2015, year_to=2026)
        cls.granta = CarModel.objects.create(make=lada, name="Granta", year_from=2011, year_to=2026)

        cls.pads = Part.objects.create(
            category=category, manufacturer=manufacturer, name="Колодки Vesta",
            slug="pads", article="BP-1", price=Decimal("3000"), stock=5,
        )
        cls.pads.compatible_models.add(cls.vesta)
        cls.granta_disc = Part.objects.create(
            category=category, manufacturer=manufacturer, name="Диск Granta",
            slug="disc", article="BD-1", price=Decimal("4000"), stock=5,
        )
        cls.granta_disc.compatible_models.add(cls.granta)
        cls.fluid = Part.objects.create(
            category=category, manufacturer=manufacturer, name="Тормозная жидкость",
            slug="fluid", article="BF-1", price=Decimal("700"), stock=5, is_universal=True,
        )

        cls.buyer = User.objects.create_user("anna", password="test-pass-123")
        cls.other = User.objects.create_user("boris", password="test-pass-123")

    def add_to_cart(self, part, quantity=1):
        return self.client.post(reverse("cart:add", args=[part.pk]), {"quantity": quantity})


class CheckoutTests(ShopTestData):
    def test_cart_quantity_is_limited_by_stock(self):
        self.add_to_cart(self.pads, 3)
        self.add_to_cart(self.pads, 3)
        self.assertEqual(self.client.session["cart"], {str(self.pads.pk): 5})

    def test_checkout_requires_login(self):
        self.add_to_cart(self.pads)
        response = self.client.get(reverse("orders:checkout"))
        self.assertRedirects(response, f"{reverse('login')}?next={reverse('orders:checkout')}")

    def test_checkout_creates_order_decreases_stock_and_keeps_price(self):
        self.client.force_login(self.buyer)
        self.add_to_cart(self.pads, 2)
        response = self.client.post(reverse("orders:checkout"), ORDER_DATA)
        order = Order.objects.get(user=self.buyer)
        self.assertRedirects(response, order.get_absolute_url())
        self.assertEqual(order.total_price, Decimal("6000"))
        Part.objects.filter(pk=self.pads.pk).update(price=Decimal("9999"))
        self.assertEqual(order.items.get().price, Decimal("3000"))
        self.pads.refresh_from_db()
        self.assertEqual(self.pads.stock, 3)
        self.assertEqual(self.client.session["cart"], {})

    def test_out_of_stock_rolls_back_everything(self):
        self.client.force_login(self.buyer)
        self.add_to_cart(self.fluid, 1)
        self.add_to_cart(self.pads, 4)
        Part.objects.filter(pk=self.pads.pk).update(stock=2)
        response = self.client.post(reverse("orders:checkout"), ORDER_DATA, follow=True)
        self.assertRedirects(response, reverse("cart:detail"))
        self.assertContains(response, "на складе 2 шт.")
        self.assertFalse(Order.objects.exists())
        self.fluid.refresh_from_db()
        self.assertEqual(self.fluid.stock, 5)

    def test_cancel_returns_stock_only_for_new_order(self):
        self.client.force_login(self.buyer)
        self.add_to_cart(self.pads, 2)
        self.client.post(reverse("orders:checkout"), ORDER_DATA)
        order = Order.objects.get(user=self.buyer)
        self.client.post(reverse("orders:cancel", args=[order.pk]))
        order.refresh_from_db()
        self.pads.refresh_from_db()
        self.assertEqual(order.status, Order.Status.CANCELLED)
        self.assertEqual(self.pads.stock, 5)

        shipped = Order.objects.create(user=self.buyer, status=Order.Status.SHIPPED, **ORDER_DATA)
        self.client.post(reverse("orders:cancel", args=[shipped.pk]))
        shipped.refresh_from_db()
        self.assertEqual(shipped.status, Order.Status.SHIPPED)

    def test_foreign_order_is_not_visible(self):
        order = Order.objects.create(user=self.buyer, **ORDER_DATA)
        self.client.force_login(self.other)
        self.assertEqual(self.client.get(order.get_absolute_url()).status_code, 404)
        response = self.client.post(reverse("orders:cancel", args=[order.pk]))
        self.assertEqual(response.status_code, 404)


class GarageCompatibilityRuleTests(ShopTestData):
    """Бизнес-правило Д11: предупреждение о запчастях, не подходящих к автомобилям гаража."""

    def setUp(self):
        GarageCar.objects.create(user=self.buyer, car_model=self.vesta, year=2019)
        self.client.force_login(self.buyer)

    def test_warning_for_part_not_fitting_any_garage_car(self):
        self.add_to_cart(self.granta_disc)
        self.add_to_cart(self.pads)
        response = self.client.get(reverse("orders:checkout"))
        self.assertContains(response, "Проверьте совместимость")
        self.assertEqual(response.context["incompatible"], [self.granta_disc])

    def test_no_warning_for_compatible_and_universal_parts(self):
        self.add_to_cart(self.pads)
        self.add_to_cart(self.fluid)
        response = self.client.get(reverse("orders:checkout"))
        self.assertNotContains(response, "Проверьте совместимость")

    def test_warning_does_not_block_order(self):
        self.add_to_cart(self.granta_disc)
        self.client.post(reverse("orders:checkout"), ORDER_DATA)
        self.assertTrue(Order.objects.filter(user=self.buyer).exists())
